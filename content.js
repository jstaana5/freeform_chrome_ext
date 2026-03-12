const DEFAULT_SPEED = 1.5;
const STORAGE_KEY = 'videoSpeed';
const MIN_SPEED = 0.25;
const MAX_SPEED = 6;
const STEP_SIZE = 0.25;
const CONTROLLER_ID = 'freeform-video-speed-controller';

let currentSpeed = DEFAULT_SPEED;

function normalizeSpeed(speed) {
	return Math.round(Number(speed) / STEP_SIZE) * STEP_SIZE;
}

function clampSpeed(speed) {
	const numericSpeed = normalizeSpeed(speed);

	if (Number.isNaN(numericSpeed)) {
		return DEFAULT_SPEED;
	}

	return Math.min(MAX_SPEED, Math.max(MIN_SPEED, numericSpeed));
}

function formatSpeed(speed) {
	return `${clampSpeed(speed).toFixed(2)}x`;
}

function getVideos() {
	return Array.from(document.querySelectorAll('video'));
}

function hasVideo() {
	return getVideos().length > 0;
}

function applySpeedToVideos(speed) {
	currentSpeed = clampSpeed(speed);

	getVideos().forEach((video) => {
		video.playbackRate = currentSpeed;
		video.defaultPlaybackRate = currentSpeed;
	});

	updateControllerDisplay();
}

function persistSpeed(speed) {
	const nextSpeed = clampSpeed(speed);
	chrome.storage.sync.set({ [STORAGE_KEY]: nextSpeed });
	applySpeedToVideos(nextSpeed);
}

function updateControllerDisplay() {
	const controller = document.getElementById(CONTROLLER_ID);

	if (!controller) {
		return;
	}

	const speedValue = controller.querySelector('[data-role="speed-value"]');
	const slider = controller.querySelector('[data-role="speed-slider"]');

	if (speedValue) {
		speedValue.textContent = formatSpeed(currentSpeed);
	}

	if (slider) {
		slider.value = String(currentSpeed);
	}
}

function removeController() {
	document.getElementById(CONTROLLER_ID)?.remove();
}

function createButton(label) {
	const button = document.createElement('button');
	button.textContent = label;
	button.style.cssText = [
		'border: 1px solid rgba(126,232,162,0.25)',
		'background: rgba(126,232,162,0.12)',
		'color: #7ee8a2',
		'width: 32px',
		'height: 32px',
		'border-radius: 8px',
		'font-size: 18px',
		'cursor: pointer',
	].join(';');
	return button;
}

function showController() {
	if (document.getElementById(CONTROLLER_ID) || !hasVideo()) {
		return;
	}

	const container = document.createElement('div');
	container.id = CONTROLLER_ID;
	container.style.cssText = [
		'position: fixed',
		'right: 20px',
		'bottom: 20px',
		'z-index: 2147483647',
		'width: 280px',
		'padding: 14px',
		'border-radius: 14px',
		'background: rgba(13,13,15,0.96)',
		'backdrop-filter: blur(10px)',
		'box-shadow: 0 12px 30px rgba(0,0,0,0.35)',
		'font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
		'color: #ffffff',
	].join(';');

	const titleRow = document.createElement('div');
	titleRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;';

	const title = document.createElement('div');
	title.textContent = 'Speed Control';
	title.style.cssText = 'font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#9ca3af;';

	const closeButton = createButton('×');
	closeButton.style.width = '28px';
	closeButton.style.height = '28px';
	closeButton.style.fontSize = '16px';
	closeButton.addEventListener('click', removeController);

	titleRow.append(title, closeButton);

	const speedValue = document.createElement('div');
	speedValue.dataset.role = 'speed-value';
	speedValue.style.cssText = 'font-size:28px;font-weight:700;margin-bottom:10px;color:#7ee8a2;';

	const controls = document.createElement('div');
	controls.style.cssText = 'display:grid;grid-template-columns:32px 1fr 32px;gap:8px;align-items:center;';

	const decreaseButton = createButton('−');
	decreaseButton.addEventListener('click', () => {
		persistSpeed(currentSpeed - STEP_SIZE);
	});

	const slider = document.createElement('input');
	slider.type = 'range';
	slider.min = String(MIN_SPEED);
	slider.max = String(MAX_SPEED);
	slider.step = String(STEP_SIZE);
	slider.dataset.role = 'speed-slider';
	slider.style.cssText = 'width:100%;accent-color:#7ee8a2;cursor:pointer;';
	slider.addEventListener('input', (event) => {
		persistSpeed(event.target.value);
	});

	const increaseButton = createButton('+');
	increaseButton.addEventListener('click', () => {
		persistSpeed(currentSpeed + STEP_SIZE);
	});

	controls.append(decreaseButton, slider, increaseButton);
	container.append(titleRow, speedValue, controls);
	document.body.appendChild(container);
	updateControllerDisplay();
}

function toggleController() {
	if (document.getElementById(CONTROLLER_ID)) {
		removeController();
		return false;
	}

	showController();
	return Boolean(document.getElementById(CONTROLLER_ID));
}

function loadAndApplySavedSpeed() {
	chrome.storage.sync.get([STORAGE_KEY], (result) => {
		const savedSpeed = clampSpeed(result[STORAGE_KEY] ?? DEFAULT_SPEED);
		applySpeedToVideos(savedSpeed);
	});
}

const observer = new MutationObserver(() => {
	applySpeedToVideos(currentSpeed);
});

observer.observe(document.documentElement, {
	childList: true,
	subtree: true,
});

chrome.storage.onChanged.addListener((changes, areaName) => {
	if (areaName !== 'sync' || !changes[STORAGE_KEY]) {
		return;
	}

	applySpeedToVideos(changes[STORAGE_KEY].newValue);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
	if (message?.type === 'SET_VIDEO_SPEED') {
		applySpeedToVideos(message.speed);
		sendResponse({ success: true });
		return;
	}

	if (message?.type === 'GET_VIDEO_STATUS') {
		sendResponse({ hasVideo: hasVideo(), speed: currentSpeed });
		return;
	}

	if (message?.type === 'TOGGLE_ON_PAGE_CONTROLLER') {
		const visible = toggleController();
		sendResponse({ success: true, visible, hasVideo: hasVideo() });
	}
});

loadAndApplySavedSpeed();
