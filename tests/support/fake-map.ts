import type { Place } from '../../src/lib/utilities/places.ts';

interface View {
	lat: number;
	lng: number;
	zoom: number;
}

/** Lets a test see what the map was told, and move it the way a visitor would. */
export const fakeMap = {
	places: [] as Place[],
	focused: undefined as string | undefined,
	fitted: [] as string[],
	move: (view: View, byUser = true) => void [view, byUser]
};
