import {externalSchema, fileSchema, timeseriesListSchema, type ExternalList, type TimeseriesList} from "../lists.js";
import {ElementUtils, NetworkUtils, RangeUtils} from "../util.js";
import {Selector} from "./selector.js";

// This is of the format {optgroup: {option: value}}.
const DEFAULT_LIST_REFERENCES: Record<string, Record<string, ExternalList[]>> = {
	"Schema Examples": {
		"Minimal Example": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Schema%20Examples/Minimal%20Example.json"
			})
		],
		"Comprehensive Example": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Schema%20Examples/Comprehensive%20Example.json"
			})
		]
	},
	"Minecraft Releases": {
		"Java Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/Java%20Edition.json"
			}),
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/misode/mcmeta/refs/heads/summary/versions/data.json",
				mapper: {
					// These keys should be erased
					"build_time": "",
					"data_pack_version": "",
					"data_pack_version_minor": "",
					"data_version": "",
					"id": "",
					"protocol_version": "",
					"release_target": "",
					"resource_pack_version": "",
					"resource_pack_version_minor": "",
					"sha1": "",
					"stable": "",
					// Version names that were reuploads, and so should be renamed
					// to reduce confusion
					"name==1.14.2 Pre-Release 4": "1.14.2 Pre-Release 4 (270720)",
					"name==1.16": "1.16 (231620)",
					"name==1.16.5 Release Candidate 1": "1.16.5 Release Candidate 1 (1558)",
					// This key should be renamed
					"release_time": "timestamp",
					// Values of "type": "release" should have that key erased
					"type==release": "",
					// Values of "type": "snapshot" should be renamed to "type": "public snapshot"
					"type==snapshot": "public snapshot",
					// This key should have its values set as keys (to act as metadata), with the
					// original key being erased
					"type": "_"
				}
			}),
		],
		"Nintendo Switch Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/Nintendo%20Switch%20Edition.json"
			})
		],
		"PlayStation 3 Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/PlayStation%203%20Edition.json"
			})
		],
		"PlayStation 4 Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/PlayStation%204%20Edition.json"
			})
		],
		"PlayStation Vita Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/PlayStation%20Vita%20Edition.json"
			})
		],
		"Wii U Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/Wii%20U%20Edition.json"
			})
		],
		"Xbox 360 Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/Xbox%20360%20Edition.json"
			})
		],
		"Xbox One Edition": [
			externalSchema.parse({
				source: "https://raw.githubusercontent.com/Nel-S/chronology-calculator/refs/heads/development/preset-lists/Minecraft%20Releases/Xbox%20One%20Edition.json"
			})
		]
	},
	"Custom": {
		"From URL": [],
		"From File Upload": []
	}
}

/* TODO: This currently features an **extreme** amount of repetition, considering
   this currently must traverse the entire tree anew for each different key in the
   mapper. We should refactor this so we only perform the traversal once.*/
function renameKeysRecursive(obj: any, keyPath: string[], replacement: string) {
	// If obj is not an object, or the keyPath has been exhausted, abort
	if (obj == null || obj == undefined || !keyPath.length) return;
	const currentKeyPart = keyPath[0];
	// If we have followed the key path down to a single key:
	if (keyPath.length == 1) {
		// Test if the desired operation is a value replacement. If so...
		const splitForValue = currentKeyPart.indexOf(ListSelector.PARSER_KEY_VALUE_DELIMETER);
		if (splitForValue != -1) {
			// Check if the current object contains the desired key, and if it is set to the desired value
			const desiredKey = currentKeyPart.slice(0, splitForValue);
			const desiredValue = currentKeyPart.slice(splitForValue + ListSelector.PARSER_KEY_VALUE_DELIMETER.length);
			if (desiredKey in obj && obj[desiredKey] == desiredValue) {
				// If so, and a replacement was provided, replace with the replacement
				if (replacement) obj[desiredKey] = replacement;
				// Otherwise if the replacement is blank, delete the key
				else delete obj[desiredKey];
				return;
			}
			// [Falls out of this eventual block if that failed...]
		// The desired operation is otherwise a key replacement. Check if the current object
		// contains the desired key. If so...
		} else if (currentKeyPart in obj) {
			// If the replacement is specified as metadata, add it as a metadata entry
			if (replacement == ListSelector.PARSER_CREATE_NEW_KEY_WITH_VALUE_DELIMETER) obj[obj[currentKeyPart]] = true;
			// If an explicit replacement was specified, rename the key.
			else if (replacement) obj[replacement] = obj[currentKeyPart];
			// In all cases, delete the existing leftover key.
			// (This is also the only thing that will trigger if the replacement was blank.)
			delete obj[currentKeyPart]; // From https://stackoverflow.com/q/4647817
			return;
		}
		// [Falls out of this eventual block if that failed...]
	}
	
	// This will only trigger if A. the key path is of length > 1, and B. the current key
	// part is a key of the current object.
	if (currentKeyPart in obj) {
		// If so, repeat recursively under that key
		renameKeysRecursive(obj[currentKeyPart], keyPath.slice(1), replacement);
		return;
	}
	// Otherwise if the current object is an array, repeat recursively under every value of the
	// array
	if (obj instanceof Array) {
		for (const branch of obj) {
			renameKeysRecursive(branch, keyPath, replacement);
		}
		return;
	}
}

class ListSelector {
	readonly listSelector: Selector<ExternalList[], HTMLSelectElement>;
	readonly urlForm: HTMLInputElement;
	readonly fileForm: HTMLInputElement;
	listCache: Record<string, TimeseriesList>;
	uploadedURLsCount: number;
	uploadedFilesCount: number;

	static readonly PARSER_KEY_DELIMETER: string = "::";
	static readonly PARSER_KEY_VALUE_DELIMETER: string = "==";
	static readonly PARSER_CREATE_NEW_KEY_WITH_VALUE_DELIMETER: string = "_";

	constructor(listElementID: string, urlElementID: string, fileElementID: string) {
		this.listSelector = new Selector<ExternalList[], HTMLSelectElement>(listElementID);
		Object.entries(DEFAULT_LIST_REFERENCES).forEach(
			// For each optgroup label, and associated entries:
			([optgroupLabel, entries]) => {
				Object.entries(entries).forEach(
					/* For each key-value entry pair, add it to the list selector under the
					   specified optgroup */
					([key, value]) => this.listSelector.add(key, value, {optgroup: optgroupLabel})
				)
			}
		);

		this.listCache = {};
		this.urlForm = ElementUtils.getElementOrThrow<HTMLInputElement>(urlElementID);
		this.fileForm = ElementUtils.getElementOrThrow<HTMLInputElement>(fileElementID);
		this.listSelector.element.addEventListener("input", () => {
			// Update URL/file upload visibilities
			this.#updateInputVisibility();
			// Custom event notifier that new list was selected
			this.listSelector.element.dispatchEvent(new CustomEvent("list-change", {
				bubbles: true,
				detail: {
					selection: this.listSelector.selection.label
				}
			}));
		});
		// These MUST be registered before any event listeners that trigger the list calculations.
		this.urlForm.addEventListener("change", this.#registerList.bind(this));
		this.fileForm.addEventListener("change", this.#registerList.bind(this));

		this.uploadedURLsCount = 0;
		this.uploadedFilesCount = 0;
	}

	#updateInputVisibility(): void {
		switch (this.listSelector.selection.label) {
			case "From URL":
				this.urlForm.classList.remove("hidden");
				this.fileForm.classList.add("hidden");
				return;
			case "From File Upload":
				this.urlForm.classList.add("hidden");
				this.fileForm.classList.remove("hidden");
				return;
			default:
				this.urlForm.classList.add("hidden");
				this.urlForm.value = "";
				this.fileForm.classList.add("hidden");
				return;
		}
	}

	#registerList(): boolean {
		const isFileUpload = !this.fileForm.classList.contains("hidden");

		// Get lookup key for upload
		let lookupKey: string;
		if (!isFileUpload) lookupKey = NetworkUtils.encodeURIIfNotAlready(this.urlForm.value);
		else {
			const fileList = this.fileForm.files;
			if (!fileList || !fileList.length) return false;
			lookupKey = URL.createObjectURL(fileList[0]);
			/* TODO: Investigate if readAsDataURL (-> Base64) would allow checking
			   if uploaded files match existing ones. If so, we should switch to that.*/
			// (new FileReader()).readAsDataURL(this.fileForm.files[0]);
		}
		
		// For uploaded URLs, we can check if the upload duplicates an existing entry.
		// If so, we can simply switch the selected list to that one and skip the upload.
		if (!isFileUpload) {
			for (const key in this.listSelector.mapper) {
				const value = this.listSelector.mapper[key];
				if (value.length != 1 || value[0].source != lookupKey) continue;
				this.listSelector.element.value = key;
				this.listSelector.element.dispatchEvent(new Event("input"));
				return true;
			}
		}

		// Roll into an ExternalList; if unable, abort.
		// TODO: Add mapping support.
		const referenceJSON = {
			source: lookupKey
		};
		let reference: ExternalList;
		try {
			reference = externalSchema.parse(referenceJSON);
		} catch {
			return false;
		}

		/* TODO: References are still saved to the selection list even when their targets aren't valid
		   lists.
		   More broadly, one way to resolve this could involve replacing externalSchemas with
		   timeseriesListSchemas immediately upon resolution (which would also alleviate the need for
		   the list cache). Perhaps URL matching could still be handled by adding an "origin" property
		   to the timeseries list schema. */
		// Attempt to get the upcoming list element's label and optgroup
		const newLabel = isFileUpload ?
			`Custom File #${++this.uploadedFilesCount}` :
			`Custom URL #${++this.uploadedURLsCount}`;
		// Admittedly adapted from Google's search result AI Overview.
		const optgroup = this.listSelector.element.querySelector(
			`option[value="${isFileUpload ? "From File Upload" : "From URL"}"]`
		)?.closest("optgroup");
		// Add to the list of potential lists, and set it as currently-selected one.
		this.listSelector.add(newLabel, [reference], optgroup ? {optgroup: optgroup} : undefined);
		this.listSelector.element.value = newLabel;
		this.listSelector.element.dispatchEvent(new Event("input"));
		return true;
	}

	async query(): Promise<TimeseriesList | null> {
		const listSelection = this.listSelector.selection;
		if (!listSelection.label) return null;

		// If current selected option is cached, use cached value
		if (listSelection.label in this.listCache) return this.listCache[listSelection.label];

		// Otherwise resolve each external reference in the list
		if (!listSelection.value?.length) return null;
		const timeseriesLists: TimeseriesList[] = [];
		for (const reference of listSelection.value) {
			// Determine if we're dealing with a file or URL
			const referenceProtocol = URL.parse(reference.source)?.protocol.slice(0, -1); // Remove trailing :, which is guaranteed to have been added
			const response = referenceProtocol && fileSchema.def.protocol?.test(referenceProtocol) ?
				// Depending on file type, query the relevant retrieval method
				await NetworkUtils.queryUploadedFile(this.fileForm.files, "chronological-calculator-list-cache", reference.source) :
				await NetworkUtils.queryURL(reference.source, "chronological-calculator-list-cache");
			if (!response || !response.ok) continue;

			// Extract JSON-esque data from response
			let responseJSON: any;
			try {
				responseJSON = await response.json();
			} catch {
				continue;
			}

			// For each entry to change in the reference's mapper:
			Object.entries(reference.mapper).forEach(
				([key, value]) => {
					// Determine the sequence of keys needed to be traversed to reach the key/value
					// we desire to change
					const keyPath = key.split(ListSelector.PARSER_KEY_DELIMETER);
					// console.log(keyPath, value, responseJSON);
					// Then recursively iterate through the object until we either find the keys
					// or exhaust the key path.
					renameKeysRecursive(responseJSON, keyPath, value);
					// console.log(keyPath, value, responseJSON);
				}
			);

			// TimeseriesList assumes the root object is a key-value object, not an array.
			// If the retrieved JSON is an array, we solve the problem by placing it inside a
			// suitable key-value object.
			if (responseJSON instanceof Array) {
				responseJSON = {entries: responseJSON}
			}
			// Add last modified date, if applicable
			if (!("lastModified" in responseJSON)) {
				responseJSON["lastModified"] = response.headers.get("Last-Modified");
			}

			// Attempt to parse as TimeSeries list
			let parsedResponse: TimeseriesList;
			try {
				parsedResponse = timeseriesListSchema.parse(responseJSON);
			} catch {
				continue;
			}
			// Add original source as a source for each entry in the list, and add to list of timeseries lists
			for (const entry of parsedResponse.entries) {
				entry.sources.push(reference.source);
			}
			timeseriesLists.push(parsedResponse);
		}

		// Merge the timeseries lists together.
		for (let i = 1; i < timeseriesLists.length; ++i) {
			const otherList = timeseriesLists[i];
			// Merge entries...
			timeseriesLists[0].entries = timeseriesLists[0].entries.concat(otherList.entries).sort(
				(a, b) => b.timestamp.getTime() - a.timestamp.getTime()
			);
			// Merge datetime resolution and metadata...
			timeseriesLists[0].highResolution ||= otherList.highResolution;
			timeseriesLists[0].metadata = [...new Set(
				timeseriesLists[0].metadata.concat(otherList.metadata)
			)];
			// Merge default labels...
			const defaultLabelDefault = timeseriesListSchema.def.in.def.shape.defaultLabel.def.defaultValue;
			if (
				timeseriesLists[0].defaultLabel == defaultLabelDefault
				&& otherList.defaultLabel != defaultLabelDefault
			) {
				timeseriesLists[0].defaultLabel = otherList.defaultLabel;
			}
			// Merge lastModified dates...
			timeseriesLists[0].lastModified =
				!timeseriesLists[0].lastModified ? otherList.lastModified :
				!otherList.lastModified ? timeseriesLists[0].lastModified :
				RangeUtils.union(timeseriesLists[0].lastModified, otherList.lastModified);
			// Merge the lastModifiedPossiblyUnknown statuses together...
			timeseriesLists[0].lastModifiedPossiblyUnknown ||= otherList.lastModifiedPossiblyUnknown;
		}
		// console.log(timeseriesLists, timeseriesLists.length);
		const timeseriesList = timeseriesLists[0];

		// Cache and return
		this.listCache[listSelection.label] = timeseriesList;
		this.listSelector.element.dispatchEvent(new CustomEvent("list-resolution", {
			bubbles: true
		}));
		return timeseriesList;
	}
}

export const listSelector = new ListSelector(
	"#list-form",
	"#list-form-url",
	"#list-form-file-upload"
);