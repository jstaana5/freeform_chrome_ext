const DEFAULT_SPEED = 1.5;
const STORAGE_KEY = 'videoSpeed';
const MIN_SPEED = 0.25;
const MAX_SPEED = 6;
const STEP_SIZE = 0.25;

const speedSlider = document.getElementById('speed-slider');
const speedDisplay = document.getElementById('speed-display');
const presetButtons = Array.from(document.querySelectorAll('.preset'));
const showButton = document.getElementById('show-btn');
const resetButton = document.getElementById('reset-btn');
const noVideoMessage = document.getElementById('no-video-msg');

function normalizeSpeed(speed) {
	return Math.round(Number(speed) / STEP_SIZE) * STEP_SIZE;
}

function clampSpeed(speed) {
	const normalizedSpeed = normalizeSpeed(speed);

	if (Number.isNaN(normalizedSpeed)) {
		return DEFAULT_SPEED;
	}

	return Math.min(MAX_SPEED, Math.max(MIN_SPEED, normalizedSpeed));
}

function formatSpeed(speed) {
	return clampSpeed(speed).toFixed(2);
}

function setActivePreset(speed) {
	presetButtons.forEach((button) => {
		button.classList.toggle('active', Number(button.dataset.speed) === speed);
	});
}

function updateUi(speed) {
	const nextSpeed = clampSpeed(speed);
	speedSlider.value = String(nextSpeed);
	speedDisplay.textContent = formatSpeed(nextSpeed);
	setActivePreset(nextSpeed);
}

function queryActiveTab(callback) {
	chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
		callback(tabs[0]);
	});
}

function sendMessageToActiveTab(message, callback = () => {}) {
	queryActiveTab((activeTab) => {
		if (!activeTab?.id) {
			callback(null);
			return;
		}

		chrome.tabs.sendMessage(activeTab.id, message, (response) => {
			if (chrome.runtime.lastError) {
				callback(null);
				return;
			}

			callback(response);
		});
	});
}

function updateVideoAvailability(hasVideo) {
	const showNoVideo = !hasVideo;
	noVideoMessage.hidden = !showNoVideo;
	showButton.disabled = showNoVideo;
}

function saveSpeed(speed) {
	const nextSpeed = clampSpeed(speed);
	updateUi(nextSpeed);

	chrome.storage.sync.set({ [STORAGE_KEY]: nextSpeed }, () => {
		sendMessageToActiveTab({
			type: 'SET_VIDEO_SPEED',
			speed: nextSpeed,
		});
	});
}

chrome.storage.sync.get([STORAGE_KEY], (result) => {
	updateUi(result[STORAGE_KEY] ?? DEFAULT_SPEED);
});

sendMessageToActiveTab({ type: 'GET_VIDEO_STATUS' }, (response) => {
	updateVideoAvailability(Boolean(response?.hasVideo));

	if (response?.speed) {
		updateUi(response.speed);
	}
});

speedSlider.addEventListener('input', (event) => {
	saveSpeed(event.target.value);
});

presetButtons.forEach((button) => {
	button.addEventListener('click', () => {
		saveSpeed(button.dataset.speed);
	});
});

resetButton.addEventListener('click', () => {
	saveSpeed(1);
});

showButton.addEventListener('click', () => {
	sendMessageToActiveTab({ type: 'TOGGLE_ON_PAGE_CONTROLLER' }, (response) => {
		updateVideoAvailability(Boolean(response?.hasVideo));
	});
});
