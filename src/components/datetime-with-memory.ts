import {DateUtils, ElementUtils} from "../util.js"
import {Selector} from "./selector.js";

const VALID_TIMEZONES: Record<string, number> = {
	"UTC-12": -12,
	"UTC-11": -11,
	"UTC-10": -10,
	"UTC-9:30": -9.5,
	"UTC-9": -9,
	"UTC-8": -8,
	"UTC-7": -7,
	"UTC-6": -6,
	"UTC-5": -5,
	"UTC-4": -4,
	"UTC-3:30": -3.5,
	"UTC-3": -3,
	"UTC-2": -2,
	"UTC-1": -1,
	"UTC": 0,
	"UTC+1": 1,
	"UTC+2": 2,
	"UTC+3": 3,
	"UTC+3:30": 3.5,
	"UTC+4": 4,
	"UTC+4:30": 4.5,
	"UTC+5": 5,
	"UTC+5:30": 5.5,
	"UTC+5:45": 5.75,
	"UTC+6": 6,
	"UTC+6:30": 6.5,
	"UTC+7": 7,
	"UTC+8": 8,
	"UTC+8:45": 8.75,
	"UTC+9": 9,
	"UTC+9:30": 9.5,
	"UTC+10": 10,
	"UTC+10:30": 10.5,
	"UTC+11": 11,
	"UTC+12": 12,
	"UTC+12:45": 12.75,
	"UTC+13": 13,
	"UTC+14": 14,
};

export class DatetimeWithMemory {
	readonly dateElement: HTMLInputElement;
	readonly utcOffsetElement: Selector<number, HTMLSelectElement>;
	highResolution: boolean;
	lastHours: number | null;
	lastMinutes: number | null;

	constructor(dateID: string, utcOffsetID: string) {
		this.dateElement = ElementUtils.getElementOrThrow<HTMLInputElement>(dateID);
		this.utcOffsetElement = new Selector(utcOffsetID, VALID_TIMEZONES);

		this.lastHours = this.lastMinutes = null;
		this.highResolution = true; // Unnecessary, but the compiler requires all properties to be given initial values in the constructor.
		this.toHighResolution();
	}

	hide(): void {
		ElementUtils.hideElement(this.dateElement);
		ElementUtils.hideElement(this.utcOffsetElement.element);
	}

	show(): void {
		ElementUtils.showElement(this.dateElement);
		ElementUtils.showElement(this.utcOffsetElement.element);
	}

	reset(): void {
		// Get user's current datetime
		const datetime = new Date();
		const desiredUTCOffset = Math.round(-datetime.getTimezoneOffset()/15)/4;
		this.dateElement.value = (this.highResolution ? DateUtils.extractDateAndTime : DateUtils.extractDate)(DateUtils.localToUTC(datetime));

		let found = false;
		for (const label in this.utcOffsetElement.mapper) {
			if (this.utcOffsetElement.mapper[label] != desiredUTCOffset) continue;
			this.utcOffsetElement.element.value = label;
			found = true;
			break;
		}
		if (!found) this.utcOffsetElement.element.value = "UTC";
	}

	read(alignment: "start" | "end" | null = null): Date | null {
		const datetime = DateUtils.getUTCDatetimeOrNull(this.dateElement);
		if (datetime == null) return null;
		if (this.highResolution) datetime.setUTCMinutes(datetime.getUTCMinutes() - 60*(this.utcOffsetElement.selection.value ?? 0));

		if (alignment == "start") {
			if (this.highResolution) datetime.setUTCSeconds(0, 0);
			else datetime.setUTCHours(0, 0, 0, 0);
		} else if (alignment == "end") {
			if (this.highResolution) datetime.setUTCSeconds(59, 999);
			else datetime.setUTCHours(23, 59, 59, 999);
		}

		return datetime;
	}

	save(): void {
		const datetime = DateUtils.getUTCDatetimeOrThrow(this.dateElement);
		this.lastHours = datetime.getUTCHours();
		this.lastMinutes = datetime.getUTCMinutes();
	}

	load(): void {
		const datetime = DateUtils.getUTCDatetimeOrThrow(this.dateElement);
		if (this.lastHours != null) datetime.setUTCHours(this.lastHours);
		if (this.lastMinutes != null) datetime.setUTCMinutes(this.lastMinutes);
		this.dateElement.value = DateUtils.extractDateAndTime(datetime);
	}

	toHighResolution(): void {
		this.highResolution = true;
		const currentDate = DateUtils.getUTCDatetimeOrNull(this.dateElement);
		this.dateElement.type = "datetime-local";
		if (!this.dateElement.inert) ElementUtils.showElement(this.utcOffsetElement.element);
		if (currentDate == null) this.reset();
		else {
			this.dateElement.value = DateUtils.extractDateAndTime(currentDate);
			this.load();
		}
	}

	toLowResolution(): void {
		const currentDate = DateUtils.getUTCDatetimeOrNull(this.dateElement);
		if (currentDate != null) this.save();

		this.highResolution = false;
		this.dateElement.type = "date";
		ElementUtils.hideElement(this.utcOffsetElement.element);
		if (currentDate == null) this.reset();
		else this.dateElement.value = DateUtils.extractDate(currentDate);
	}
}