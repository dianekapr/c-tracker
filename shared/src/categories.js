// Category-specific details, stored in CollectionItem.attributes. Anything that
// is filtered across categories is a real column instead.
const text = (key, label) => ({ key, label, type: 'text' });
const number = (key, label) => ({ key, label, type: 'number' });

export const CATEGORY_FIELDS = {
  photocard: [text('cardType', 'Card type'), number('widthMm', 'Width (mm)'), number('heightMm', 'Height (mm)')],
  album: [text('edition', 'Edition'), text('inclusions', 'Inclusions')],
  photobook: [number('pages', 'Pages'), text('edition', 'Edition')],
  merchandise: [text('manufacturer', 'Manufacturer'), text('size', 'Size')],
  doll: [number('heightCm', 'Height (cm)'), text('manufacturer', 'Manufacturer')],
  other: [text('description', 'Description')],
};
