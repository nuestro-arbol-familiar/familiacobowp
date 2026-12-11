/**
 * Árbol Genealógico Fácil — scripts del panel.
 */
(function ($) {
	'use strict';

	$(function () {
		var frame = null;

		$(document).on('click', '.agf-select-photo', function (event) {
			event.preventDefault();

			if (typeof wp === 'undefined' || !wp.media) {
				return;
			}

			var field = $(this).closest('.agf-photo-field');

			if (!frame) {
				frame = wp.media({
					title: 'Seleccionar fotografía',
					button: { text: 'Usar esta fotografía' },
					library: { type: 'image' },
					multiple: false
				});

				frame.on('select', function () {
					var selection = frame.state().get('selection').first();
					if (!selection) {
						return;
					}

					var attachment = selection.toJSON();
					var url = attachment.url;
					if (attachment.sizes && attachment.sizes.medium) {
						url = attachment.sizes.medium.url;
					}

					var target = frame._agfField || field;
					target.find('.agf-photo-id').val(attachment.id);
					target.find('.agf-photo-preview').empty().append(
						$('<img>').attr('src', url).attr('alt', '')
					);
					target.find('.agf-remove-photo').prop('hidden', false);
					target.find('.agf-select-photo').text('Cambiar fotografía');
				});
			}

			frame._agfField = field;
			frame.open();
		});

		$(document).on('click', '.agf-remove-photo', function (event) {
			event.preventDefault();

			var field = $(this).closest('.agf-photo-field');
			field.find('.agf-photo-id').val('0');
			field.find('.agf-photo-preview').html('<span class="agf-photo-placeholder">Sin foto</span>');
			field.find('.agf-remove-photo').prop('hidden', true);
			field.find('.agf-select-photo').text('Seleccionar fotografía');
		});

		/* Confirmaciones (eliminar, reemplazar al importar...). */
		document.addEventListener(
			'click',
			function (event) {
				var target = event.target.closest('[data-agf-confirm]');
				if (!target) {
					return;
				}
				if (!window.confirm(target.getAttribute('data-agf-confirm'))) {
					event.preventDefault();
					event.stopPropagation();
				}
			},
			true
		);
	});
})(jQuery);
