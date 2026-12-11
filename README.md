# Cantonese Speaking Practice App

A single-page web application for students to practice Cantonese phonemes at home with audio recording capabilities.

## Features

## Features

- **Therapist & Student Modes**: Clean, accessible UI suitable for clinical or home use.
- **Phoneme Selection**: Choose from multiple Cantonese phonemes (ng, gw, kw, etc.).
- **Practice Sessions**: 12 images per phoneme with associated Cantonese words.
- **🎛️ Multi-Layer Cueing System** (designed for speech therapy):
  - **Visual Cue**: Toggle to reveal the written Cantonese word.
  - **Jyutping Cue**: Toggle to show romanized pronunciation.
  - **Auditory Cue**: "Hear Correct Answer" button (separate from user recording).
  - **Articulatory Cue**: Animated GIF showing mouth/tongue movements.
- **🎙️ Audio Recording**: 2.5-second recording limit per attempt. Record, playback, and clear.
- **Vowel Formant Feedback**: Live vocal-tract and F1/F2 views during vowel practice, with optional local camera-based jaw and lip cues.
- **Navigation**: Easy cycling through all 12 images with wrap-around.
- **Offline-Ready**: Practice, recording, formant tracking, and the optional camera model run locally after dependencies are installed.

## Project Structure

```
Cantonese Speaking Web App/
├── index.html          # Main HTML file with all views
├── style.css           # Responsive styling
├── script.js           # All JavaScript logic
├── tasks.json          # Phoneme data and word entries
├── img/
│   └── placeholder.jpg # Placeholder images
└── README.md           # This file
```

## File Descriptions

### index.html
Contains three main views:
1. **Main View** - Start button to begin practicing
2. **Task List View** - Grid of phonemes to choose from
3. **Practice View** - Image display, word information, recording, and navigation

### style.css
- Responsive design (mobile, tablet, desktop)
- Gradient backgrounds and smooth animations
- Touch-friendly buttons and controls
- Card-based layout

### script.js
Main functionality:
- Loads `tasks.json` on page load
- Manages view transitions
- Handles image display and word information
- Recording control using MediaRecorder API
- Image cycling with wraparound

### tasks.json
Data structure with phonemes and associated words:
```json
[
  {
    "phoneme": "ng",
    "words": [
      {
        "word": "字",
        "jyutping": "XXX1",
        "image": "img/word.jpg",
        "example": "example sentence"
      }
    ]
  }
]
```

## How to Use

1. **Start the local server**: Run `npm install` once, then `npm start` and open `http://localhost:3000`. Microphone and camera access require a secure context such as localhost.
2. **Click Start**: Begin a practice session
3. **Select a Phoneme**: Choose from the available phonemes
4. **Practice**:
   - View the image
   - Click "Show Word" to reveal the Cantonese word and Jyutping
   - Click "Record" to record your pronunciation
   - In the **元音** category, use the live tracker and optional camera controls for visual feedback
   - Click "Next" to move to the next image (cycles after 12)
5. **Record Audio**: 
   - Click "Record" to start
   - Speak into your microphone
   - Click "Stop Recording" to finish
   - Listen to your recording in the playback area
   - Click "Clear Recording" to start over

## Adding Your Own Content

### Replace Images
1. Add your image files to the `img/` folder (e.g., `img/five.jpg`)
2. Update `tasks.json` to point to the correct image paths

### Add New Phonemes
Edit `tasks.json` to add more phonemes:
```json
{
  "phoneme": "p",
  "words": [
    {
      "word": "爬",
      "jyutping": "paa4",
      "image": "img/climb.jpg",
      "example": "paa4 san1"
    }
    // ... add 11 more words for exactly 12 per phoneme
  ]
}
```

## Browser Requirements

- Modern browser with:
  - ES6 JavaScript support
  - MediaRecorder API (for recording)
  - getUserMedia API (for microphone access)
- Microphone permission (for recording feature)

### Tested on:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Android)

## Recording Feature

The app uses the browser's native MediaRecorder API:
- Request microphone access on first use
- Records in WebM format
- Plays back recordings locally (no data sent anywhere)
- Clear recordings to try again

## Tips for Content Creators

1. **Image Specifications**:
   - Format: JPG, PNG, or WebP
   - Size: ~400x300 pixels (4:3 ratio)
   - File size: Keep under 500KB for fast loading

2. **Cantonese Romanization**:
   - Use standard Jyutping (e.g., "ng5", "gwa1")
   - Include tone marks (1-6)

3. **Example Sentences**:
   - Highlight the target word using the word itself
   - Keep sentences simple and natural
   - Include tone numbers in Jyutping

## Customization

### Change Colors
Edit the gradient colors in `style.css`:
```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

### Adjust Layout
- Modify `grid-template-columns` in `.phoneme-grid` for different phoneme button layouts
- Change `aspect-ratio` in `.image-container` for different image sizes

### Add More Features
The JavaScript is modular and can be extended with:
- Scoring system
- Progress tracking
- Different recording formats
- Statistics/analytics

## Troubleshooting

### "tasks.json not found"
- Ensure `tasks.json` is in the same directory as `index.html`
- Check browser console for error details

### Recording not working
- Browser may not support MediaRecorder API
- Check microphone permissions in browser settings
- Try a different browser (Chrome or Firefox recommended)

### Images not showing
- Verify image paths in `tasks.json`
- Check that image files exist in the `img/` folder
- Use absolute paths if needed: `file:///path/to/img/image.jpg`

## Performance Notes

- Loads all 12 images upfront (consider lazy loading for large datasets)
- Recording stored in memory (suitable for practice sessions)
- No backend required - works completely client-side

## Future Enhancements

- [ ] Progress tracking and statistics
- [ ] Spaced repetition algorithm
- [ ] Comparison with native speaker recordings
- [ ] Difficulty levels
- [ ] Phoneme combinations
- [ ] Export recordings
- [ ] Quiz mode

## License

Free to use for educational purposes.

## Support

For issues or questions, check the troubleshooting section or review the browser console for error messages.
