export type SequencedEvent = { seq: number };

export function drainContiguousEvents<T extends SequencedEvent>(
	lastSeq: number,
	buffered: Map<number, T>,
): T[] {
	const events: T[] = [];
	let nextSeq = lastSeq + 1;
	while (buffered.has(nextSeq)) {
		const event = buffered.get(nextSeq)!;
		buffered.delete(nextSeq);
		events.push(event);
		nextSeq += 1;
	}
	return events;
}