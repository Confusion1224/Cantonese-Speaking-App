const sdk = require("microsoft-cognitiveservices-speech-sdk");
const fs = require("fs");
const path = require('path');

const your_subscription_key = process.env.SPEECH_KEY;
const your_service_region = process.env.SPEECH_REGION || "eastus";

async function speechToTextFile(filePath) {
    if (!fs.existsSync(filePath)) throw new Error('Audio file not found: ' + filePath);
    if (!your_subscription_key) throw new Error('Speech recognition is not configured');

    const speechConfig = sdk.SpeechConfig.fromSubscription(your_subscription_key, your_service_region);
    speechConfig.speechRecognitionLanguage = "zh-HK";

    const audioBuffer = fs.readFileSync(filePath);
    const audioConfig = sdk.AudioConfig.fromWavFileInput(audioBuffer);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    const result = await new Promise((resolve, reject) => {
        recognizer.recognizeOnceAsync(
            (result) => resolve(result),
            (error) => reject(error)
        );
    });

    recognizer.close();

    if (result.reason === sdk.ResultReason.RecognizedSpeech) {
        return result.text;
    }

    if (result.reason === sdk.ResultReason.NoMatch) {
        return '';
    }

    if (result.reason === sdk.ResultReason.Canceled) {
        const cancellation = sdk.CancellationDetails.fromResult(result);
        const err = new Error('Canceled: ' + cancellation.reason + (cancellation.errorDetails ? ' - ' + cancellation.errorDetails : ''));
        throw err;
    }
}

module.exports = {
    speechToTextFile
};

// If run directly, perform recognition on a default file path
if (require.main === module) {
    (async () => {
        try {
            const audioFile = process.argv[2] || path.join(process.cwd(), '花.wav');
            const text = await speechToTextFile(audioFile);
            console.log('Recognized:', text);
        } catch (err) {
            console.error(err);
        }
    })();
}