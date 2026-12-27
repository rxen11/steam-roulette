import type { SVGProps } from 'react';

export function RouletteIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<circle cx="12" cy="12" r="9" />
			<circle cx="12" cy="12" r="3" />
			<line x1="12" y1="3" x2="12" y2="9" />
			<line x1="12" y1="15" x2="12" y2="21" />
			<line x1="3" y1="12" x2="9" y2="12" />
			<line x1="15" y1="12" x2="21" y2="12" />
			<line x1="5.64" y1="5.64" x2="9.88" y2="9.88" />
			<line x1="14.12" y1="14.12" x2="18.36" y2="18.36" />
			<line x1="18.36" y1="5.64" x2="14.12" y2="9.88" />
			<line x1="9.88" y1="14.12" x2="5.64" y2="18.36" />
		</svg>
	);
}

export function SoundOnIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
			<path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
			<path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
		</svg>
	);
}

export function SoundOffIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
			<line x1="22" y1="9" x2="16" y2="15" />
			<line x1="16" y1="9" x2="22" y2="15" />
		</svg>
	);
}

export function SlidersIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<line x1="4" y1="6" x2="20" y2="6" />
			<circle cx="9" cy="6" r="2" fill="currentColor" />
			<line x1="4" y1="12" x2="20" y2="12" />
			<circle cx="15" cy="12" r="2" fill="currentColor" />
			<line x1="4" y1="18" x2="20" y2="18" />
			<circle cx="11" cy="18" r="2" fill="currentColor" />
		</svg>
	);
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" {...props}>
			<line x1="6" y1="6" x2="18" y2="18" />
			<line x1="18" y1="6" x2="6" y2="18" />
		</svg>
	);
}

export function PlayIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" {...props}>
			<polygon points="6 4 20 12 6 20 6 4" />
		</svg>
	);
}

export function InstallIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<path d="M12 3v12" />
			<polyline points="7 10 12 15 17 10" />
			<path d="M5 20h14" />
		</svg>
	);
}

export function StoreIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
			<line x1="3" y1="6" x2="21" y2="6" />
			<path d="M16 10a4 4 0 0 1-8 0" />
		</svg>
	);
}

export function LibraryIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<rect x="3" y="3" width="7" height="7" rx="1" />
			<rect x="14" y="3" width="7" height="7" rx="1" />
			<rect x="3" y="14" width="7" height="7" rx="1" />
			<rect x="14" y="14" width="7" height="7" rx="1" />
		</svg>
	);
}

export function BanIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<circle cx="12" cy="12" r="9" />
			<line x1="5.64" y1="5.64" x2="18.36" y2="18.36" />
		</svg>
	);
}

export function RefreshIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<path d="M21 12a9 9 0 1 1-2.64-6.36" />
			<polyline points="21 3 21 9 15 9" />
		</svg>
	);
}

export function ChevronDownIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<polyline points="6 9 12 15 18 9" />
		</svg>
	);
}

export function CheckIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<polyline points="20 6 9 17 4 12" />
		</svg>
	);
}

export function HistoryIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
			<path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
			<polyline points="3 3 3 8 8 8" />
			<polyline points="12 7 12 12 15.5 14" />
		</svg>
	);
}
