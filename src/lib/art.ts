// Web addresses of the icon parts, e.g. art['motor-shield'].
const files = import.meta.glob<string>('../../Assets/icons/parts/*.webp', { eager: true, query: '?url', import: 'default' });
export const art = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]));
