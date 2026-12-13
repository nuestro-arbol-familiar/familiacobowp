/**
 * Árbol Genealógico Fácil — interacción del frontend.
 * Zoom, arrastre, pellizco y modal de ficha.
 */
(function () {
	'use strict';

	var MIN_SCALE = 0.2;
	var MAX_SCALE = 3;
	var ZOOM_STEP = 1.2;
	var suppressUntil = 0;
	var musicPlayer = null;
	var musicButtons = [];

	function clamp(value, min, max) {
		return Math.min(max, Math.max(min, value));
	}

	function distance(a, b) {
		var dx = a.x - b.x;
		var dy = a.y - b.y;
		return Math.sqrt(dx * dx + dy * dy);
	}

	function boot() {
		var apps = document.querySelectorAll('[data-agf-app]');
		for (var i = 0; i < apps.length; i++) {
			initApp(apps[i]);
		}
		initMusic();
	}

	/* ---------- Música de fondo ---------- */

	function syncMusic(playing) {
		for (var i = 0; i < musicButtons.length; i++) {
			var button = musicButtons[i];
			button.classList.toggle('is-playing', playing);
			button.setAttribute('aria-pressed', playing ? 'true' : 'false');
			button.setAttribute(
				'aria-label',
				playing ? 'Silenciar música de fondo' : 'Activar música de fondo'
			);
			button.title = playing ? 'Silenciar música de fondo' : 'Activar música de fondo';
		}
	}

	function getMusicPlayer(src) {
		if (musicPlayer) {
			return musicPlayer;
		}

		musicPlayer = document.createElement('audio');
		musicPlayer.loop = true;
		musicPlayer.preload = 'none';
		musicPlayer.volume = 0.5;
		musicPlayer.setAttribute('aria-hidden', 'true');
		musicPlayer.src = src;

		musicPlayer.addEventListener('play', function () {
			syncMusic(true);
		});
		musicPlayer.addEventListener('pause', function () {
			syncMusic(false);
		});

		document.body.appendChild(musicPlayer);
		return musicPlayer;
	}

	function initMusic() {
		var buttons = document.querySelectorAll('[data-agf-music]');
		if (!buttons.length) {
			return;
		}

		for (var i = 0; i < buttons.length; i++) {
			musicButtons.push(buttons[i]);

			(function (button) {
				button.addEventListener('click', function () {
					var src = button.getAttribute('data-agf-audio') || '';
					if (!src) {
						return;
					}

					var player = getMusicPlayer(src);

					if (player.paused) {
						var playback = player.play();
						if (playback && typeof playback.catch === 'function') {
							playback.catch(function () {
								syncMusic(false);
							});
						}
					} else {
						player.pause();
					}
				});
			})(buttons[i]);
		}
	}

	function initApp(root) {
		if (!root || root.getAttribute('data-agf-ready') === '1') {
			return;
		}

		var viewport = root.querySelector('[data-agf-viewport]');
		var canvas = root.querySelector('[data-agf-canvas]');
		if (!viewport || !canvas) {
			return;
		}
		root.setAttribute('data-agf-ready', '1');

		var canvasWidth = parseFloat(canvas.getAttribute('data-width')) || canvas.offsetWidth;
		var canvasHeight = parseFloat(canvas.getAttribute('data-height')) || canvas.offsetHeight;
		var scale = 1;
		var tx = 0;
		var ty = 0;
		var interacted = false;
		var zoomValue = root.querySelector('[data-agf-zoom-value]');
		var modal = root.querySelector('[data-agf-modal]');
		var modalTimer = null;

		function apply() {
			canvas.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
			if (zoomValue) {
				zoomValue.textContent = Math.round(scale * 100) + '%';
			}
		}

		function fit(markClean) {
			var viewportWidth = viewport.clientWidth;
			var viewportHeight = viewport.clientHeight;
			if (!viewportWidth || !viewportHeight || !canvasWidth || !canvasHeight) {
				return;
			}

			var next = Math.min(
				1,
				(viewportWidth - 32) / canvasWidth,
				(viewportHeight - 32) / canvasHeight
			);
			scale = clamp(next, MIN_SCALE, 1);
			tx = (viewportWidth - canvasWidth * scale) / 2;
			ty = Math.max(12, (viewportHeight - canvasHeight * scale) / 2);

			if (markClean) {
				interacted = false;
			}
			apply();
		}

		function zoomTo(nextScale, centerX, centerY) {
			nextScale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
			var worldX = (centerX - tx) / scale;
			var worldY = (centerY - ty) / scale;

			scale = nextScale;
			tx = centerX - worldX * scale;
			ty = centerY - worldY * scale;
			interacted = true;
			apply();
		}

		function zoomByButton(factor) {
			zoomTo(scale * factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
		}

		var zoomIn = root.querySelector('[data-agf-zoom-in]');
		var zoomOut = root.querySelector('[data-agf-zoom-out]');
		var reset = root.querySelector('[data-agf-reset]');

		if (zoomIn) {
			zoomIn.addEventListener('click', function () {
				zoomByButton(ZOOM_STEP);
			});
		}
		if (zoomOut) {
			zoomOut.addEventListener('click', function () {
				zoomByButton(1 / ZOOM_STEP);
			});
		}
		if (reset) {
			reset.addEventListener('click', function () {
				fit(true);
			});
		}

		/* ---------- Impresión / PDF ---------- */

		var printButton = root.querySelector('[data-agf-print]');

		function preparePrint() {
			var printableWidth = 960;
			var printableHeight = 620;
			var printScale = Math.min(1, printableWidth / canvasWidth, printableHeight / canvasHeight);

			root.style.setProperty('--agf-print-scale', String(printScale));
			root.style.setProperty('--agf-print-height', (canvasHeight * printScale) + 'px');
		}

		function cleanupPrint() {
			root.style.removeProperty('--agf-print-scale');
			root.style.removeProperty('--agf-print-height');
		}

		if (printButton) {
			printButton.addEventListener('click', function () {
				preparePrint();
				window.print();
			});
		}

		window.addEventListener('beforeprint', preparePrint);
		window.addEventListener('afterprint', cleanupPrint);

		viewport.addEventListener(
			'wheel',
			function (event) {
				if (!event.ctrlKey && !event.metaKey) {
					return;
				}
				event.preventDefault();
				var rect = viewport.getBoundingClientRect();
				var factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
				zoomTo(scale * factor, event.clientX - rect.left, event.clientY - rect.top);
			},
			{ passive: false }
		);

		/* ---------- Arrastre y pellizco ---------- */

		var pointers = new Map();
		var panning = false;
		var moved = false;
		var startX = 0;
		var startY = 0;
		var startTx = 0;
		var startTy = 0;
		var pinch = null;

		function beginPinch() {
			var points = Array.from(pointers.values());
			if (points.length < 2) {
				return;
			}
			var rect = viewport.getBoundingClientRect();
			pinch = {
				distance: Math.max(1, distance(points[0], points[1])),
				scale: scale,
				tx: tx,
				ty: ty,
				mx: (points[0].x + points[1].x) / 2 - rect.left,
				my: (points[0].y + points[1].y) / 2 - rect.top
			};
			panning = false;
			moved = true;
		}

		viewport.addEventListener('pointerdown', function (event) {
			if (event.pointerType === 'mouse' && event.button !== 0) {
				return;
			}

			pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

			if (pointers.size === 1) {
				panning = true;
				moved = false;
				startX = event.clientX;
				startY = event.clientY;
				startTx = tx;
				startTy = ty;
				viewport.classList.add('is-panning');
			} else if (pointers.size === 2) {
				beginPinch();
			}
		});

		window.addEventListener('pointermove', function (event) {
			if (!pointers.has(event.pointerId)) {
				return;
			}

			pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

			if (pinch && pointers.size >= 2) {
				var points = Array.from(pointers.values());
				var rect = viewport.getBoundingClientRect();
				var currentDistance = Math.max(1, distance(points[0], points[1]));
				var nextScale = clamp(
					pinch.scale * (currentDistance / pinch.distance),
					MIN_SCALE,
					MAX_SCALE
				);
				var worldX = (pinch.mx - pinch.tx) / pinch.scale;
				var worldY = (pinch.my - pinch.ty) / pinch.scale;
				var mx = (points[0].x + points[1].x) / 2 - rect.left;
				var my = (points[0].y + points[1].y) / 2 - rect.top;

				scale = nextScale;
				tx = mx - worldX * nextScale;
				ty = my - worldY * nextScale;
				interacted = true;
				apply();
				return;
			}

			if (!panning) {
				return;
			}

			var dx = event.clientX - startX;
			var dy = event.clientY - startY;

			if (!moved && Math.abs(dx) + Math.abs(dy) > 5) {
				moved = true;
			}

			if (moved) {
				event.preventDefault();
				tx = startTx + dx;
				ty = startTy + dy;
				interacted = true;
				apply();
			}
		});

		function endPointer(event) {
			if (!pointers.has(event.pointerId)) {
				return;
			}
			pointers.delete(event.pointerId);

			if (pointers.size === 0) {
				if (moved) {
					suppressUntil = (window.performance ? performance.now() : Date.now()) + 350;
				}
				panning = false;
				pinch = null;
				moved = false;
				viewport.classList.remove('is-panning');
			} else if (pointers.size === 1) {
				var point = Array.from(pointers.values())[0];
				pinch = null;
				panning = true;
				moved = true;
				startX = point.x;
				startY = point.y;
				startTx = tx;
				startTy = ty;
			}
		}

		window.addEventListener('pointerup', endPointer);
		window.addEventListener('pointercancel', endPointer);

		/* ---------- Ficha modal ---------- */

		function modalOpenCount(delta) {
			var current = parseInt(document.body.getAttribute('data-agf-modals') || '0', 10) || 0;
			current = Math.max(0, current + delta);
			document.body.setAttribute('data-agf-modals', String(current));
			document.body.classList.toggle('agf-no-scroll', current > 0);
		}

		function openModal(card) {
			if (!modal) {
				return;
			}

			var person = {};
			try {
				person = JSON.parse(card.getAttribute('data-agf-person') || '{}') || {};
			} catch (error) {
				person = {};
			}

			var nameEl = modal.querySelector('[data-agf-modal-name]');
			var datesEl = modal.querySelector('[data-agf-modal-dates]');
			var relationsEl = modal.querySelector('[data-agf-modal-relations]');
			var bioEl = modal.querySelector('[data-agf-modal-bio]');
			var photoEl = modal.querySelector('[data-agf-modal-photo]');
			var initialsEl = modal.querySelector('[data-agf-modal-initials]');

			if (nameEl) {
				nameEl.textContent = person.name || '';
			}

			/* Fechas como chips etiqueta + valor. */
			if (datesEl) {
				datesEl.textContent = '';
				var facts = [];
				if (person.birth) {
					facts.push({ label: 'Nacimiento', value: person.birth });
				}
				if (person.death) {
					facts.push({ label: 'Fallecimiento', value: person.death });
				}
				for (var f = 0; f < facts.length; f++) {
					var chip = document.createElement('span');
					chip.className = 'agf-fact';

					var chipLabel = document.createElement('span');
					chipLabel.className = 'agf-fact-label';
					chipLabel.textContent = facts[f].label;

					var chipValue = document.createElement('span');
					chipValue.className = 'agf-fact-value';
					chipValue.textContent = facts[f].value;

					chip.appendChild(chipLabel);
					chip.appendChild(chipValue);
					datesEl.appendChild(chip);
				}
				datesEl.hidden = facts.length === 0;
			}

			/* Relaciones como filas etiqueta + valor. */
			if (relationsEl) {
				relationsEl.textContent = '';
				var relations = [];
				if (person.parents && person.parents.length) {
					relations.push({ label: 'Padres', value: person.parents.join(' y ') });
				}
				if (person.partner) {
					relations.push({
						label: 'Pareja',
						value: person.partner + (person.partnerStatus ? ' (' + person.partnerStatus + ')' : '')
					});
				}
				for (var r = 0; r < relations.length; r++) {
					var row = document.createElement('div');
					row.className = 'agf-relation-row';

					var rowLabel = document.createElement('span');
					rowLabel.className = 'agf-relation-label';
					rowLabel.textContent = relations[r].label;

					var rowValue = document.createElement('span');
					rowValue.className = 'agf-relation-value';
					rowValue.textContent = relations[r].value;

					row.appendChild(rowLabel);
					row.appendChild(rowValue);
					relationsEl.appendChild(row);
				}
				relationsEl.hidden = relations.length === 0;
			}

			if (bioEl) {
				bioEl.textContent = person.bio || '';
				bioEl.hidden = !person.bio;
			}

			if (initialsEl) {
				initialsEl.textContent = person.initials || '';
			}

			if (photoEl) {
				photoEl.onerror = function () {
					photoEl.hidden = true;
					if (initialsEl) {
						initialsEl.hidden = false;
					}
				};
				if (person.photo) {
					photoEl.src = person.photo;
					photoEl.alt = person.name || '';
					photoEl.hidden = false;
					if (initialsEl) {
						initialsEl.hidden = true;
					}
				} else {
					photoEl.hidden = true;
					photoEl.removeAttribute('src');
					if (initialsEl) {
						initialsEl.hidden = false;
					}
				}
			}

			if (modalTimer) {
				window.clearTimeout(modalTimer);
				modalTimer = null;
			}

			modal.hidden = false;
			modal._agfReturnFocus = document.activeElement;
			modalOpenCount(1);

			window.requestAnimationFrame(function () {
				modal.classList.add('is-open');
			});

			var closeButton = modal.querySelector('.agf-modal-close');
			if (closeButton) {
				closeButton.focus();
			}
		}

		function closeModal() {
			if (!modal || modal.hidden) {
				return;
			}

			modal.classList.remove('is-open');
			modalOpenCount(-1);

			modalTimer = window.setTimeout(function () {
				modal.hidden = true;
				modalTimer = null;
			}, 220);

			var returnFocus = modal._agfReturnFocus;
			if (returnFocus && typeof returnFocus.focus === 'function') {
				returnFocus.focus();
			}
		}

		if (modal) {
			modal.addEventListener('click', function (event) {
				if (event.target.closest('[data-agf-close]')) {
					event.preventDefault();
					closeModal();
				}
			});

			document.addEventListener('keydown', function (event) {
				if (event.key === 'Escape' && !modal.hidden) {
					closeModal();
				}
			});
		}

		/* Abre la ficha al pulsar una tarjeta; ignora el clic tras arrastrar. */
		viewport.addEventListener('click', function (event) {
			var now = window.performance ? performance.now() : Date.now();
			if (now < suppressUntil) {
				event.preventDefault();
				event.stopPropagation();
				return;
			}

			var card = event.target.closest('.agf-card');
			if (!card || !viewport.contains(card)) {
				return;
			}

			event.preventDefault();
			openModal(card);
		});

		/* Mantiene la vista inicial mientras el usuario no interactúe. */
		var resizeTimer = null;
		window.addEventListener('resize', function () {
			if (resizeTimer) {
				window.clearTimeout(resizeTimer);
			}
			resizeTimer = window.setTimeout(function () {
				if (!interacted) {
					fit(false);
				}
			}, 120);
		});

		if (typeof window.ResizeObserver === 'function') {
			var lastWidth = 0;
			var lastHeight = 0;
			var observer = new window.ResizeObserver(function () {
				var width = viewport.clientWidth;
				var height = viewport.clientHeight;
				if (!width || !height) {
					return;
				}
				if (Math.abs(width - lastWidth) < 2 && Math.abs(height - lastHeight) < 2) {
					return;
				}
				lastWidth = width;
				lastHeight = height;
				if (!interacted) {
					fit(false);
				}
			});
			observer.observe(viewport);
		}

		fit(false);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', boot);
	} else {
		boot();
	}
})();
