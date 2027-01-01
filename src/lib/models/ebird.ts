export interface Observation {
	speciesCode: string;
	comName: string;
	sciName: string;
	locId: string;
	locName: string;
	/** Local time at the location: `YYYY-MM-DD HH:mm`, or `YYYY-MM-DD` when no time was given. */
	obsDt: string;
	/** Missing when the observer recorded presence ("X") without a count. */
	howMany?: number;
	lat: number;
	lng: number;
	obsValid: boolean;
	obsReviewed: boolean;
	locationPrivate: boolean;
	subId: string;
}

export interface Hotspot {
	locId: string;
	locName: string;
	countryCode: string;
	subnational1Code: string;
	subnational2Code?: string;
	lat: number;
	lng: number;
	latestObsDt?: string;
	numSpeciesAllTime?: number;
	numChecklistsAllTime?: number;
}

export interface HotspotInfo {
	locId: string;
	name: string;
	latitude: number;
	longitude: number;
	countryName: string;
	subnational1Name?: string;
	subnational2Name?: string;
	isHotspot: boolean;
}

export interface ChecklistSummary {
	subId: string;
	numSpecies: number;
	isoObsDate: string;
}

export interface SpeciesTaxonomy {
	sciName: string;
	comName: string;
	speciesCode: string;
	category: string;
	/** The species that a subspecies or domestic type counts as. */
	reportAs?: string;
	taxonOrder: number;
	bandingCodes: string[];
	comNameCodes: string[];
	sciNameCodes: string[];
	order: string;
	familyCode: string;
	familyComName: string;
	familySciName: string;
}

export interface SpeciesRecord extends SpeciesTaxonomy {
	objectID: string;
	hybrid: boolean;
	regions: string[];
}
