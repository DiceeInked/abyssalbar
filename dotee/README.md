# DOTEE Movement 0.4

A visual prototype of DOTEE's dot-grid movement and local identity controls.

## Included
- White background with an evenly spaced, light-gray dot grid.
- Local dot starts centered and is four times the radius of ordinary grid dots.
- A bottom identity panel with a live dot preview and up to three alphanumeric initials.
- Tapping the dot preview opens the device's native color picker.
- Initials appear in bold white text, centered with a small inset from the dot's edge.
- Dragging pans the grid while the nearest grid point becomes the temporary selection.
- The selected dot smoothly fades from the user's chosen color toward gray while dragging, then fades back to its chosen color on release.
- Camera movement is smoothed during dragging and eased when settling on the selected point.
- Responsive canvas rendering for mobile screens.

## Intentionally not included
- The Sun/public room.
- Participants or multiplayer.
- Microphone access, audio, or WebRTC.
- Accounts or cloud persistence.
- Normal-world proximity audio.

## Implementation notes
- Grid spacing: 48 CSS pixels.
- Ordinary dot radius: 5.4 CSS pixels.
- Selected dot radius: four times the ordinary dot radius.
- Canvas rendering is device-pixel-ratio aware and capped at 2× for performance.
- Color transition duration: 190 ms.
- Camera drag-follow uses interpolation; release recentering uses an eased animation.

## Testing status
The JavaScript can be syntax-checked independently, but this does not prove browser rendering or iPhone Safari behavior. Test the deployed page on an iPhone, especially dragging, release settling, and opening the native color picker.
