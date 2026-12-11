const ToJyutping = require('to-jyutping');

function textToJyutping(text) {
	if (!text) return '';
	return ToJyutping.getJyutpingText(String(text));
}

module.exports = {
	textToJyutping
};

// If run directly, print example
if (require.main === module) {
	console.log(textToJyutping('你好'));
}