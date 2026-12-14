# DOTEE Movement 0.1

A first visual prototype of DOTEE's grid movement mechanic.

## Included
- White background and evenly spaced light-gray dot grid.
- Local committed position, initially centered.
- Local dot is twice the ordinary dot size.
- Pastel color selection using a hue wheel.
- Optional identifier of up to three alphanumeric characters.
- Pointer/touch dragging across the grid.
- The grid dot nearest the screen center becomes the preview selection.
- Preview dot grows to twice size but remains gray.
- Releasing commits the preview position, colors the dot, and smoothly recenters the camera.
- Responsive canvas rendering for mobile screens.

## Intentionally not included
- The Sun/public room.
- Participants or multiplayer.
- Microphone access, audio, or WebRTC.
- Accounts or cloud persistence.
- Normal-world proximity audio.

## Test notes
This is the first implementation pass. It has been committed to the repository, but still needs testing in a real browser, especially touch dragging and hue-wheel interaction on iPhone.

## Open implementation note
Grid spacing is currently 48 CSS pixels and ordinary dot radius is 2.7 CSS pixels. These are prototype values, not final design decisions.
