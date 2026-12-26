import { useEffect, useState } from 'react';
import type { GameEntry } from '../core/types.ts';

interface GameCoverProps {
	game: GameEntry;
	compactFallback?: boolean;
}

export function GameCover({ game, compactFallback = false }: GameCoverProps) {
	const [urlIdx, setUrlIdx] = useState(0);

	useEffect(() => {
		setUrlIdx(0);
	}, [game.appid]);

	const src = game.coverUrls[urlIdx];
	if (!src) {
		return (
			<div className="sr-cover-fallback" style={compactFallback ? { fontSize: '10px', padding: '4px' } : undefined}>
				{game.name}
			</div>
		);
	}

	return (
		<img
			className="sr-cover-img"
			src={src}
			alt={game.name}
			decoding="async"
			loading="eager"
			draggable={false}
			onError={() => setUrlIdx((prev) => prev + 1)}
		/>
	);
}
