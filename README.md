# Dual Window Sync

**English** · [Français](#français) · [github.com/denisb3142/dual-window-sync](https://github.com/denisb3142/dual-window-sync)

A LUNA Add On for working on two screens. LUNA can open a second window (`Window > New
Alternate Window`), but each window keeps its own track selection. Dual Window Sync gives them
the same one: select a track in either window and the other follows.

Requires LUNA 3.1.3 or later. It is a button-sized floating window, made to sit beside the
transport bar.

![Dual Window Sync](screenshot.png)

## Features

- **Both ways.** The last window you changed decides, and the others take its selection: one
  track, several, or none.
- **The selected track comes into view.** If it is hidden in the other window, LUNA scrolls
  that window to it, in the Mixer and in the Timeline. If it is already in view, nothing moves.
- **On or off in one click.** Click the button to turn the sync on or off. Your choice is kept
  the next time.
- **A light that tells the truth.** It is lit only while the windows really share the
  selection. An empty amber ring means the sync is on and waiting for a session or an alternate
  window; grey means it is off. Point at the button to read the state.
- **Stays where you put it.** Its place is the same for every session.
- **Control surfaces too.** Selecting a track on a Mackie Control type surface moves both
  windows, and a track picked in the alternate window is selected on the surface.
- **Nothing in the undo history.** The sync adds no undo step.

## Good to know

- **Closing the window stops the sync.** Leave the button open while you work.
- **Only the track selection is shared.** The time range, the selected notes, the page and the
  zoom stay each window's own.
- When the sync starts, and when you open another alternate window, the main window's selection
  wins.
- `Hide Floating Windows` hides the button along with LUNA's plugin windows. A LUNA Add On
  cannot be placed inside the transport bar itself.

Tested on LUNA 3.1.3 (macOS), with one alternate window and a Mackie Control. Not tested on
Windows.

## Installation

**From the LUNA Showcase**, once it is listed there: open LUNA's Add Ons showcase, find Dual
Window Sync and click Install.

**From GitHub**: in LUNA's Add Ons showcase, import
`https://github.com/denisb3142/dual-window-sync`: LUNA installs the `.lunaaddon` file of the
latest release. You can also download that file from the
[releases](https://github.com/denisb3142/dual-window-sync/releases) page and open it with LUNA.

## How to use it

1. Open an alternate window with `Window > New Alternate Window`, and move it to your second
   screen.
2. Open `Add Ons > Windows > Dual Window Sync`. Drag the small window by its title bar to a free
   spot, such as the right of the transport bar. It comes back to that place.
3. Click the icon to turn the sync on or off. When the light is lit, select a track in either
   window: the other follows.

## Development

The Add On is plain HTML and JavaScript with no build step: `manifest.json`, `index.html`,
`logic.js` (shares the selection, no DOM) and `main.js` (the button). It uses only the typed,
documented calls of the LUNA Builder SDK 3.1.3, through its bundled script
`vendor/luna.global.js`; a test checks that.

```sh
npm install
npm test        # runs against the SDK's simulated engine; LUNA is not needed
```

To try changes in LUNA, link or copy this folder into LUNA's Add Ons folder:
`/Library/Application Support/Universal Audio/LUNA/Add Ons` on macOS. With the LUNA Builder
SDK, run `ua-builder install`.

## License

MIT, see [LICENSE](LICENSE). `vendor/luna.global.js` is the LUNA Builder SDK by Universal
Audio, Inc., under the Apache License 2.0 (see `vendor/`).

LUNA is a trademark of Universal Audio, Inc. Mackie Control is a trademark of LOUD Audio, LLC.
This project is not affiliated with either company.

---

## Français

[English](#dual-window-sync) · [github.com/denisb3142/dual-window-sync](https://github.com/denisb3142/dual-window-sync)

Un Add On LUNA pour travailler sur deux écrans. LUNA peut ouvrir une deuxième fenêtre
(`Window > New Alternate Window`), mais chaque fenêtre garde sa propre sélection de pistes.
Dual Window Sync leur donne la même : sélectionnez une piste dans l'une, l'autre suit.

Nécessite LUNA 3.1.3 ou plus récent. C'est une fenêtre flottante de la taille d'un bouton, faite
pour rester à côté de la barre de transport.

## Fonctions

- **Dans les deux sens.** La dernière fenêtre modifiée décide, et les autres prennent sa
  sélection : une piste, plusieurs ou aucune.
- **La piste sélectionnée devient visible.** Si elle est cachée dans l'autre fenêtre, LUNA fait
  défiler cette fenêtre jusqu'à elle, dans le Mixer comme dans le Timeline. Si elle est déjà
  visible, rien ne bouge.
- **Un clic pour activer ou couper.** Cliquez sur le bouton pour activer ou couper la synchro.
  Votre choix est conservé pour la fois suivante.
- **Un voyant fiable.** Il est allumé seulement quand les fenêtres partagent vraiment la
  sélection. Un cercle jaune vide signifie que la synchro est activée et attend une session ou
  une fenêtre alternative ; gris, elle est coupée. Passez la souris sur le bouton pour lire
  l'état.
- **Reste où vous la mettez.** Sa place est la même pour toutes les sessions.
- **Les surfaces de contrôle aussi.** Sélectionner une piste sur une surface de type Mackie
  Control change les deux fenêtres, et une piste choisie dans la fenêtre alternative est
  sélectionnée sur la surface.
- **Rien dans l'historique d'annulation.** La synchro n'ajoute aucune étape à annuler.

## Bon à savoir

- **Fermer la fenêtre arrête la synchro.** Laissez le bouton ouvert pendant que vous travaillez.
- **Seule la sélection de pistes est partagée.** La plage de temps, les notes sélectionnées, la
  page et le zoom restent propres à chaque fenêtre.
- Au démarrage de la synchro, et quand vous ouvrez une autre fenêtre alternative, c'est la
  sélection de la fenêtre principale qui l'emporte.
- `Hide Floating Windows` cache le bouton en même temps que les fenêtres de plugins de LUNA. Un
  Add On LUNA ne peut pas être placé dans la barre de transport elle-même.

Testé sur LUNA 3.1.3 (macOS), avec une fenêtre alternative et une Mackie Control. Non testé sur
Windows.

## Installation

**Depuis le Showcase de LUNA**, une fois l'Add On référencé : ouvrez le Showcase des Add Ons dans
LUNA, trouvez Dual Window Sync et cliquez sur Install.

**Depuis GitHub** : dans le Showcase des Add Ons de LUNA, importez
`https://github.com/denisb3142/dual-window-sync` : LUNA installe le fichier `.lunaaddon` de la
dernière release. Vous pouvez aussi télécharger ce fichier depuis la page des
[releases](https://github.com/denisb3142/dual-window-sync/releases) et l'ouvrir avec LUNA.

## Comment l'utiliser

1. Ouvrez une fenêtre alternative avec `Window > New Alternate Window`, et placez-la sur votre
   deuxième écran.
2. Ouvrez `Add Ons > Windows > Dual Window Sync`. Faites glisser la petite fenêtre par sa barre
   de titre vers un endroit libre, par exemple à droite de la barre de transport. Elle revient
   à cette place.
3. Cliquez sur l'icône pour activer ou couper la synchro. Quand le voyant est allumé,
   sélectionnez une piste dans l'une des fenêtres : l'autre suit.

## Développement

L'Add On est en HTML et JavaScript simples, sans étape de compilation : `manifest.json`,
`index.html`, `logic.js` (partage la sélection, sans DOM) et `main.js` (le bouton). Il utilise
uniquement les fonctions typées et documentées du LUNA Builder SDK 3.1.3, par son script
empaqueté `vendor/luna.global.js` ; un test le vérifie.

```sh
npm install
npm test        # s'exécute sur le moteur simulé du SDK ; LUNA n'est pas nécessaire
```

Pour essayer des changements dans LUNA, liez ou copiez ce dossier dans le dossier Add Ons de
LUNA : `/Library/Application Support/Universal Audio/LUNA/Add Ons` sur macOS. Avec le LUNA
Builder SDK, lancez `ua-builder install`.

## Licence

MIT, voir [LICENSE](LICENSE). `vendor/luna.global.js` est le LUNA Builder SDK d'Universal Audio,
Inc., sous licence Apache 2.0 (voir `vendor/`).

LUNA est une marque d'Universal Audio, Inc. Mackie Control est une marque de LOUD Audio, LLC. Ce
projet n'est affilié à aucune de ces deux sociétés.
