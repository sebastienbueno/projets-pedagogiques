#!/usr/bin/env python3
"""Voix de synthèse et horodatage des mots pour les cinq phrases.

Usage :  python3 outils/voz.py [voix] [numéros…]        (voix : ef_dora, em_alex ou em_santa)
Écrit audio/frase-N.wav (voix, précédée de 0,7 s de silence) et datos/frase-N.json (début et
durée de chaque mot). Modèle : Kokoro-82M (Apache 2.0), hors du dépôt ; son dossier est donné
par la variable KOKORO (il contient kokoro-q8.onnx et voces.npz). Pour le reconstituer :
  npm pack kokoro-q8-shards kokoro-js   → concaténer les six parts en kokoro-q8.onnx ;
  voces.npz = np.savez des fichiers voices/e*.bin de kokoro-js, lus en float32 (-1, 1, 256).
Dépendances : pip install kokoro-onnx librosa soundfile.
Le premier mot de chaque phrase (un article, que la voix avale) est accentué et son volume
remonté au niveau du reste. L'horodatage est obtenu en alignant (DTW sur MFCC) la phrase sur ses mots prononcés un à un.
"""
import json, os, re, sys
import numpy as np, soundfile as sf, librosa
from kokoro_onnx import Kokoro
from kokoro_onnx.tokenizer import Tokenizer

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
MODELE = os.environ.get('KOKORO', os.path.join(RACINE, 'modelo-voz'))
VITESSE, AVANT, APRES = 0.8, 0.7, 0.6
AMORCE = {3, 4, 5}  # phrases dites après une amorce coupée ensuite (premier mot avalé sinon)

def phrases():
    js = open(os.path.join(RACINE, 'js', 'escena.js'), encoding='utf-8').read()
    return re.findall(r"^  '(.+)',$", js, flags=re.M)

def mfcc(a, sr):
    m = librosa.feature.mfcc(y=a, sr=sr, n_mfcc=13, hop_length=240, n_fft=960)  # pas de 10 ms
    return (m - m.mean(axis=1, keepdims=True)) / (m.std(axis=1, keepdims=True) + 1e-6)

def coupe(a):
    _, (i, j) = librosa.effects.trim(a, top_db=35)
    return i, j

def avec_fond(son, sr, graine):
    """Ajoute un très léger souffle (bruit brun, vers −50 dB) sur toute la durée. Beaucoup d'enceintes,
    de tablettes et de sorties Bluetooth se mettent en veille sur un silence numérique et mangent le
    début du premier son : avec ce fond, elles sont déjà réveillées quand la voix commence."""
    bruit = np.cumsum(np.random.default_rng(graine).standard_normal(len(son))).astype(np.float64)
    bruit -= np.convolve(bruit, np.ones(2001) / 2001, 'same')  # retire la dérive lente
    bruit *= 0.003 / (np.sqrt(np.mean(bruit ** 2)) + 1e-9)
    m = int(0.03 * sr); bruit[:m] *= np.linspace(0, 1, m); bruit[-m:] *= np.linspace(1, 0, m)
    return (son + bruit).astype(np.float32)

def main():
    args = sys.argv[1:]
    voix = args.pop(0) if args and not args[0].isdigit() else 'ef_dora'
    numeros = [int(x) for x in args] or [1, 2, 3, 4, 5]
    k = Kokoro(os.path.join(MODELE, 'kokoro-q8.onnx'), os.path.join(MODELE, 'voces.npz'))
    tk = Tokenizer()
    dire = lambda texte: k.create(texte, voice=voix, speed=VITESSE, lang='es')
    for n in numeros:
        phrase = phrases()[n - 1]
        mots = phrase.split(' ')
        # Phonèmes de la phrase ; le premier mot reçoit un accent pour ne pas être avalé.
        ph = tk.phonemize(phrase.replace('*', ''), 'es').replace('eɪ', 'ei')
        premier, _, reste = ph.partition(' ')
        if n in AMORCE:
            # Amorce : la voix avale l'article en tout début d'énoncé. On lui fait dire « Mira… » avant
            # la phrase, puis on coupe l'amorce dans le silence qui la suit.
            a, sr = k.create('mˈiɾa… ' + ph, voice=voix, speed=VITESSE, is_phonemes=True, trim=False)
            pas = sr // 100
            e = np.array([np.sqrt(np.mean(a[i * pas:(i + 1) * pas] ** 2)) for i in range(len(a) // pas)])
            calme = e < 0.004
            # le plus long silence entre 0,3 s et 1,8 s : c'est la pause après l'amorce
            meilleur, debut_s = (0, 0), None
            for i in range(30, 180):
                if calme[i] and debut_s is None: debut_s = i
                if not calme[i] and debut_s is not None:
                    if i - debut_s > meilleur[1] - meilleur[0]: meilleur = (debut_s, i)
                    debut_s = None
            assert meilleur[1] - meilleur[0] >= 8, f'phrase {n} : pas de silence net après l\'amorce'
            print(f'  amorce coupée à {meilleur[1] / 100:.2f} s (silence de {(meilleur[1] - meilleur[0]) * 10} ms)')
            a = a[max(0, (meilleur[1] - 3) * pas):]
        else:
            if 'ˈ' not in premier: premier = re.sub(r'([aeiou])', r'ˈ\1', premier, count=1)
            a, sr = k.create(premier + ' ' + reste, voice=voix, speed=VITESSE, is_phonemes=True)
        i0, i1 = coupe(a); a = a[i0:i1]
        # Les mots un à un, mis bout à bout, avec la frontière de chacun.
        morceaux, bornes, pos = [], [], 0
        for m in mots:
            w, _ = dire(re.sub(r'[*.,]', '', m)); j0, j1 = coupe(w); w = w[j0:j1]
            morceaux.append(w); bornes.append(pos); pos += len(w)
        ref = np.concatenate(morceaux)
        _, chemin = librosa.sequence.dtw(X=mfcc(ref, sr), Y=mfcc(a, sr), metric='euclidean')
        chemin = chemin[::-1]  # (trame de ref, trame de la phrase), croissant
        debuts = []
        for b in bornes:
            tr = b / 240
            debuts.append(float(chemin[np.searchsorted(chemin[:, 0], tr), 1]) * 240 / sr)
        debuts[0] = 0.0
        # Volume du premier mot remonté au niveau moyen de la phrase (au plus +9 dB), en rampe douce.
        n1 = int(max(0.12, debuts[1]) * sr)
        eff = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-9)
        gain = min(2.8, max(1.0, eff(a[n1:n1 + 2 * sr]) / eff(a[:n1])))
        rampe = np.ones(len(a), np.float32); rampe[:n1] = gain
        m = int(0.05 * sr); rampe[n1:n1 + m] = np.linspace(gain, 1, m)
        a = a * rampe
        fin = len(a) / sr
        liste = []
        for i, m in enumerate(mots):
            suivant = debuts[i + 1] if i + 1 < len(mots) else fin
            liste.append({'texte': m, 't': round(AVANT + debuts[i], 3), 'd': round(max(0.08, suivant - debuts[i]), 3)})
        son = np.concatenate([np.zeros(int(AVANT * sr), np.float32), a.astype(np.float32), np.zeros(int(APRES * sr), np.float32)])
        son *= 0.89 / max(1e-6, float(np.abs(son).max()))
        son = avec_fond(son, sr, n)
        sf.write(os.path.join(RACINE, 'audio', f'frase-{n}.wav'), son, sr)
        json.dump({'voix': voix, 'vitesse': VITESSE, 'mots': liste}, open(os.path.join(RACINE, 'datos', f'frase-{n}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(n, voix, f'gain 1er mot ×{gain:.1f}', f'{len(son) / sr:.2f} s', ' '.join(f"{x['texte']}@{x['t']:.2f}" for x in liste))

main()
