function getTripItineraryNotesPrefix(storageKey = window.getHandyTravelKitStorageKeyForNotes()) {
  if (typeof storageKey !== "string" || !storageKey) {
    throw new Error("The active Travel Kit storage scope is unavailable.");
  }
  return `handy-itinerary-notes:${encodeURIComponent(storageKey)}:`;
}

function getTripItineraryNotesKey(tripId, storageKey) {
  if (typeof tripId !== "string" || !tripId.trim()) {
    throw new TypeError("A saved trip ID is required for itinerary notes.");
  }
  return `${getTripItineraryNotesPrefix(storageKey)}${encodeURIComponent(tripId)}`;
}

function saveTripItineraryNotes(tripId, notes) {
  if (typeof notes !== "string" || notes.length > 2000) {
    throw new TypeError("Itinerary notes must be text no longer than 2,000 characters.");
  }
  try {
    const key = getTripItineraryNotesKey(tripId);
    localStorage.setItem(key, JSON.stringify({ notes, saved: new Date().toISOString() }));
    return true;
  } catch (error) {
    console.error("Could not save itinerary notes.", error);
    return false;
  }
}

function getTripItineraryNotes(tripId) {
  try {
    const key = getTripItineraryNotesKey(tripId);
    const scopedValue = localStorage.getItem(key);
    if (scopedValue !== null) {
      const stored = JSON.parse(scopedValue);
      return typeof stored?.notes === "string" ? stored.notes : "";
    }

    const storageKey = window.getHandyTravelKitStorageKeyForNotes();
    if (storageKey === "handy-travel-kit") {
      const legacyKey = `handy-itinerary-notes:${tripId}`;
      const legacyValue = localStorage.getItem(legacyKey);
      if (legacyValue !== null) {
        const stored = JSON.parse(legacyValue);
        if (typeof stored?.notes === "string") {
          localStorage.setItem(key, legacyValue);
          localStorage.removeItem(legacyKey);
          return stored.notes;
        }
      }
    }
    return "";
  } catch (error) {
    console.error("Could not read itinerary notes.", error);
    return "";
  }
}

function clearTripItineraryNotes(tripId) {
  try {
    const key = getTripItineraryNotesKey(tripId);
    localStorage.removeItem(key);
    if (window.getHandyTravelKitStorageKeyForNotes() === "handy-travel-kit") {
      localStorage.removeItem(`handy-itinerary-notes:${tripId}`);
    }
    return true;
  } catch (error) {
    console.error("Could not clear itinerary notes.", error);
    return false;
  }
}

function getAllTripItineraryNotes() {
  const notesMap = Object.create(null);
  try {
    const prefix = getTripItineraryNotesPrefix();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      try {
        const stored = JSON.parse(localStorage.getItem(key));
        if (typeof stored?.notes === "string") {
          notesMap[decodeURIComponent(key.slice(prefix.length))] = stored.notes;
        }
      } catch (error) {
        console.error("Could not read an itinerary note.", error);
      }
    }
  } catch (error) {
    console.error("Could not read all itinerary notes.", error);
  }
  return notesMap;
}

const itineraryNotesInput = document.querySelector("#itineraryNotesInput");
const saveTripNotesButton = document.querySelector("#saveTripNotes");
const clearTripNotesButton = document.querySelector("#clearTripNotes");
const itineraryNotesStatus = document.querySelector("#itineraryNotesStatus");
const displayedItineraryNotes = document.querySelector("#displayedItineraryNotes");

function getActiveItineraryNotesTripId() {
  return typeof window.getHandyActiveTravelKitId === "function"
    ? window.getHandyActiveTravelKitId()
    : null;
}

function renderTripItineraryNotes() {
  const tripId = getActiveItineraryNotesTripId();
  const savedNotes = tripId ? getTripItineraryNotes(tripId) : "";
  const available = Boolean(tripId);

  itineraryNotesInput.disabled = !available;
  if (!available) {
    itineraryNotesInput.value = "";
    saveTripNotesButton.disabled = true;
    clearTripNotesButton.disabled = true;
    itineraryNotesStatus.textContent = "Save or select a trip to add notes.";
    displayedItineraryNotes.hidden = true;
    displayedItineraryNotes.replaceChildren();
    return;
  }

  itineraryNotesInput.value = savedNotes;
  saveTripNotesButton.disabled = true;
  clearTripNotesButton.disabled = !savedNotes;
  itineraryNotesStatus.textContent = savedNotes
    ? "Notes are saved on this device for the selected trip."
    : "No notes saved for this trip yet.";
  displayedItineraryNotes.hidden = false;
  displayedItineraryNotes.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.textContent = savedNotes || "No itinerary notes yet.";
  displayedItineraryNotes.append(paragraph);
}

function hasUnsavedTripItineraryNotes() {
  const tripId = getActiveItineraryNotesTripId();
  return Boolean(tripId && itineraryNotesInput.value.trim() !== getTripItineraryNotes(tripId));
}

itineraryNotesInput.addEventListener("input", () => {
  const tripId = getActiveItineraryNotesTripId();
  const savedNotes = tripId ? getTripItineraryNotes(tripId) : "";
  const hasUnsavedChanges = Boolean(tripId && itineraryNotesInput.value.trim() !== savedNotes);
  saveTripNotesButton.disabled = !tripId || !hasUnsavedChanges;
  itineraryNotesStatus.textContent = hasUnsavedChanges
    ? "You have unsaved itinerary note changes."
    : savedNotes
      ? "Notes are saved on this device for the selected trip."
      : "No notes saved for this trip yet.";
});

saveTripNotesButton.addEventListener("click", () => {
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId) return;
  const notes = itineraryNotesInput.value.trim();
  if (!saveTripItineraryNotes(tripId, notes)) {
    itineraryNotesStatus.textContent = "Could not save itinerary notes on this device.";
    return;
  }
  renderTripItineraryNotes();
  itineraryNotesStatus.textContent = "Itinerary notes saved.";
});

clearTripNotesButton.addEventListener("click", () => {
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId || !clearTripItineraryNotes(tripId)) {
    itineraryNotesStatus.textContent = "Could not clear itinerary notes.";
    return;
  }
  itineraryNotesInput.value = "";
  renderTripItineraryNotes();
  itineraryNotesStatus.textContent = "Itinerary notes cleared.";
});

window.renderTripItineraryNotes = renderTripItineraryNotes;
window.hasUnsavedTripItineraryNotes = hasUnsavedTripItineraryNotes;
window.saveTripItineraryNotes = saveTripItineraryNotes;
window.getTripItineraryNotes = getTripItineraryNotes;
window.clearTripItineraryNotes = clearTripItineraryNotes;
window.getAllTripItineraryNotes = getAllTripItineraryNotes;
window.renderTripItineraryNotes();

const FREE_TIER_MAX_DAYS = 3;
const PREMIUM_TIER_MAX_DAYS = -1;
const TRIP_DAYS_STORAGE_PREFIX = "handy-trip-days";
const itineraryDaysContainer = document.querySelector("#itineraryDaysContainer");
const itineraryDaysList = document.querySelector("#itineraryDaysList");
const itineraryDaysStatus = document.querySelector("#itineraryDaysStatus");
const dayLimitMessage = document.querySelector("#dayLimitMessage");
const addDayButton = document.querySelector("#addDayBtn");
const dayPlannerModal = document.querySelector("#dayPlannerModal");
const dayPlannerForm = document.querySelector("#dayPlannerForm");
const dayPlannerTitle = document.querySelector("#dayPlannerTitle");
const dayPlannerStatus = document.querySelector("#dayPlannerStatus");
const dayTitleField = document.querySelector("#dayTitleField");
const dayDateField = document.querySelector("#dayDateField");
const newDayTitle = document.querySelector("#newDayTitle");
const newDayDate = document.querySelector("#newDayDate");
const newDayNotes = document.querySelector("#newDayNotes");
const saveDayButton = document.querySelector("#saveDayBtn");
const itineraryItemModal = document.querySelector("#itineraryItemModal");
const itineraryItemForm = document.querySelector("#itineraryItemForm");
const itineraryItemTitle = document.querySelector("#itineraryItemTitle");
const itineraryItemName = document.querySelector("#itineraryItemName");
const itineraryItemTime = document.querySelector("#itineraryItemTime");
const itineraryItemLocation = document.querySelector("#itineraryItemLocation");
const itineraryItemNotes = document.querySelector("#itineraryItemNotes");
const itineraryItemStatus = document.querySelector("#itineraryItemStatus");
const saveItineraryItemButton = document.querySelector("#saveItineraryItemBtn");
let currentItineraryPremium = false;
let editingItineraryDayId = null;
let editingItineraryItemDayId = null;
let editingItineraryItemId = null;
let itineraryDaysRenderRequest = 0;

function getTripItineraryDaysPrefix(storageKey = window.getHandyTravelKitStorageKeyForNotes()) {
  if (typeof storageKey !== "string" || !storageKey) {
    throw new Error("The active Travel Kit storage scope is unavailable.");
  }
  return `${TRIP_DAYS_STORAGE_PREFIX}:${encodeURIComponent(storageKey)}:`;
}

function getTripItineraryDaysKey(tripId, storageKey) {
  if (typeof tripId !== "string" || !tripId.trim()) {
    throw new TypeError("A saved trip ID is required for itinerary days.");
  }
  return `${getTripItineraryDaysPrefix(storageKey)}${encodeURIComponent(tripId)}`;
}

function isValidItineraryDate(value) {
  if (value === null || value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function createItineraryDayId() {
  return globalThis.crypto?.randomUUID?.()
    || `day-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function validateItineraryDay(day, index, seenIds) {
  if (!day || typeof day !== "object" || Array.isArray(day)) {
    throw new Error("A saved itinerary day is invalid.");
  }
  const id = typeof day.id === "string" && day.id.trim() ? day.id : createItineraryDayId();
  const title = typeof day.title === "string" && day.title.trim()
    ? day.title.trim()
    : `Day ${index + 1}`;
  const notes = typeof day.notes === "string" ? day.notes : "";
  const date = day.date || null;
  if (id.length > 100 || title.length > 80 || notes.length > 2000 || !isValidItineraryDate(date)) {
    throw new Error("A saved itinerary day contains invalid details.");
  }
  if (seenIds.has(id)) throw new Error("Itinerary day IDs must be unique.");
  seenIds.add(id);
  const seenItemIds = new Set();
  const items = Array.isArray(day.items)
    ? day.items.map((item, itemIndex) => validateItineraryItem(item, itemIndex, seenItemIds))
    : [];
  return {
    id,
    title,
    notes,
    date,
    items,
    created: typeof day.created === "string" ? day.created : new Date().toISOString()
  };
}

function isValidItineraryTime(value) {
  return value === null
    || value === ""
    || (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
}

function validateItineraryItem(item, index, seenIds) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new Error("A saved itinerary activity is invalid.");
  }
  const id = typeof item.id === "string" && item.id.trim() ? item.id : createItineraryDayId();
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const location = typeof item.location === "string" ? item.location.trim() : "";
  const notes = typeof item.notes === "string" ? item.notes.trim() : "";
  const time = item.time || null;
  if (!title || title.length > 80 || location.length > 100 || notes.length > 500 || !isValidItineraryTime(time)) {
    throw new Error("A saved itinerary activity contains invalid details.");
  }
  if (seenIds.has(id)) throw new Error("Itinerary activity IDs must be unique.");
  seenIds.add(id);
  return {
    id,
    title,
    time,
    location,
    notes,
    created: typeof item.created === "string" ? item.created : new Date().toISOString()
  };
}

function persistTripItineraryDays(tripId, days) {
  localStorage.setItem(getTripItineraryDaysKey(tripId), JSON.stringify(days));
}

function getTripItineraryDays(tripId) {
  const key = getTripItineraryDaysKey(tripId);
  let value = localStorage.getItem(key);
  let legacyKey = null;
  if (value === null && window.getHandyTravelKitStorageKeyForNotes() === "handy-travel-kit") {
    legacyKey = `${TRIP_DAYS_STORAGE_PREFIX}:${tripId}`;
    value = localStorage.getItem(legacyKey);
  }
  if (value === null) return [];

  const stored = JSON.parse(value);
  if (!Array.isArray(stored)) throw new Error("Saved itinerary days are not in a valid format.");
  const seenIds = new Set();
  const days = stored.map((day, index) => validateItineraryDay(day, index, seenIds));
  if (legacyKey) {
    persistTripItineraryDays(tripId, days);
    localStorage.removeItem(legacyKey);
  }
  return days;
}

async function getItineraryPremiumStatus() {
  if (typeof window.getHandyTravelKitPremiumStatus !== "function") {
    throw new Error("Premium status is unavailable. Open Account and try again.");
  }
  return Boolean(await window.getHandyTravelKitPremiumStatus());
}

async function addTripItineraryDay(tripId, dayProps = {}) {
  const days = getTripItineraryDays(tripId);
  let isPremium = false;
  let premiumStatusVerified = false;
  try {
    isPremium = await getItineraryPremiumStatus();
    premiumStatusVerified = true;
  } catch (error) {
    console.error("Could not verify Premium status for itinerary days.", error);
  }

  if (!isPremium && days.length >= FREE_TIER_MAX_DAYS) {
    throw new Error(premiumStatusVerified
      ? `Free trips can have up to ${FREE_TIER_MAX_DAYS} itinerary days. Premium unlocks unlimited days.`
      : "Could not verify Premium status. Connect and try again to add more days.");
  }

  const title = isPremium && typeof dayProps.title === "string" && dayProps.title.trim()
    ? dayProps.title.trim()
    : `Day ${days.length + 1}`;
  const notes = typeof dayProps.notes === "string" ? dayProps.notes.trim() : "";
  const date = isPremium ? dayProps.date || null : null;
  if (title.length > 80 || notes.length > 2000 || !isValidItineraryDate(date)) {
    throw new Error("Enter a title up to 80 characters, notes up to 2,000 characters, and a valid date.");
  }

  const day = {
    id: createItineraryDayId(),
    title,
    notes,
    date,
    created: new Date().toISOString()
  };
  persistTripItineraryDays(tripId, [...days, day]);
  return day;
}

async function editTripItineraryDay(tripId, dayId, updates) {
  if (!await getItineraryPremiumStatus()) {
    throw new Error("Editing itinerary days is a Premium feature.");
  }
  const days = getTripItineraryDays(tripId);
  const dayIndex = days.findIndex((day) => day.id === dayId);
  if (dayIndex < 0) return false;
  const nextDay = validateItineraryDay({
    ...days[dayIndex],
    ...updates,
    id: dayId
  }, dayIndex, new Set(days.filter((day) => day.id !== dayId).map((day) => day.id)));
  days[dayIndex] = nextDay;
  persistTripItineraryDays(tripId, days);
  return true;
}

async function deleteTripItineraryDay(tripId, dayId) {
  if (!await getItineraryPremiumStatus()) {
    throw new Error("Deleting itinerary days is a Premium feature.");
  }
  const days = getTripItineraryDays(tripId);
  const nextDays = days.filter((day) => day.id !== dayId);
  if (nextDays.length === days.length) return false;
  persistTripItineraryDays(tripId, nextDays);
  return true;
}

function getTripItineraryDayCount(tripId) {
  return getTripItineraryDays(tripId).length;
}

function getTripItineraryDayLimitMessage(tripId, isPremium) {
  const count = getTripItineraryDayCount(tripId);
  return isPremium
    ? `Unlimited days — ${count} planned.`
    : `${count} of ${FREE_TIER_MAX_DAYS} free days planned. Premium unlocks unlimited days.`;
}

function getTripItineraryData(tripId, isPremium) {
  const days = getTripItineraryDays(tripId);
  return {
    notes: getTripItineraryNotes(tripId),
    days,
    dayCount: days.length,
    dayLimitMessage: isPremium
      ? `Unlimited days — ${days.length} planned.`
      : `${days.length} of ${FREE_TIER_MAX_DAYS} free days planned. Premium unlocks unlimited days.`,
    isPremium: Boolean(isPremium)
  };
}

function closeDayPlanner() {
  dayPlannerModal.hidden = true;
  editingItineraryDayId = null;
  dayPlannerForm.reset();
}

function closeItineraryItemPlanner() {
  itineraryItemModal.hidden = true;
  editingItineraryItemDayId = null;
  editingItineraryItemId = null;
  itineraryItemForm.reset();
}

function openItineraryItemPlanner(dayId, item = null) {
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId) {
    itineraryDaysStatus.textContent = "Save or select a trip before adding activities.";
    return;
  }
  editingItineraryItemDayId = dayId;
  editingItineraryItemId = item?.id || null;
  itineraryItemTitle.textContent = item ? "Edit activity" : "Add an activity";
  saveItineraryItemButton.textContent = item ? "Save changes" : "Save activity";
  itineraryItemName.value = item?.title || "";
  itineraryItemTime.value = item?.time || "";
  itineraryItemLocation.value = item?.location || "";
  itineraryItemNotes.value = item?.notes || "";
  itineraryItemStatus.textContent = "";
  itineraryItemModal.hidden = false;
  itineraryItemName.focus();
}

async function saveItineraryItem(event) {
  event.preventDefault();
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId || !editingItineraryItemDayId) {
    itineraryItemStatus.textContent = "Save or select a trip before adding activities.";
    return;
  }
  const title = itineraryItemName.value.trim();
  if (!title) {
    itineraryItemStatus.textContent = "Enter an activity name.";
    return;
  }
  const itemProps = {
    title,
    time: itineraryItemTime.value || null,
    location: itineraryItemLocation.value.trim(),
    notes: itineraryItemNotes.value.trim()
  };
  if (title.length > 80 || itemProps.location.length > 100 || itemProps.notes.length > 500 || !isValidItineraryTime(itemProps.time)) {
    itineraryItemStatus.textContent = "Check the activity name, location, time, and notes.";
    return;
  }

  const wasEditing = Boolean(editingItineraryItemId);
  saveItineraryItemButton.disabled = true;
  try {
    const days = getTripItineraryDays(tripId);
    const dayIndex = days.findIndex((day) => day.id === editingItineraryItemDayId);
    if (dayIndex < 0) throw new Error("This itinerary day is no longer available.");
    const seenIds = new Set(days[dayIndex].items.map((item) => item.id));
    if (editingItineraryItemId) {
      const itemIndex = days[dayIndex].items.findIndex((item) => item.id === editingItineraryItemId);
      if (itemIndex < 0) throw new Error("This activity is no longer available.");
      const previous = days[dayIndex].items[itemIndex];
      seenIds.delete(previous.id);
      days[dayIndex].items[itemIndex] = validateItineraryItem({
        ...previous,
        ...itemProps
      }, itemIndex, seenIds);
    } else {
      days[dayIndex].items.push(validateItineraryItem({
        id: createItineraryDayId(),
        ...itemProps,
        created: new Date().toISOString()
      }, days[dayIndex].items.length, seenIds));
    }
    persistTripItineraryDays(tripId, days);
    closeItineraryItemPlanner();
    await renderTripItineraryDays();
    showToast(wasEditing ? "Itinerary activity updated." : "Activity added to the day.");
  } catch (error) {
    console.error("Could not save the itinerary activity.", error);
    itineraryItemStatus.textContent = error.message || "Could not save this activity.";
  } finally {
    saveItineraryItemButton.disabled = false;
  }
}

function openDayPlanner(day = null) {
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId) {
    itineraryDaysStatus.textContent = "Save or select a trip before adding itinerary days.";
    return;
  }
  editingItineraryDayId = day?.id || null;
  dayPlannerTitle.textContent = day ? "Edit itinerary day" : "Add a day";
  saveDayButton.textContent = day ? "Save changes" : "Save day";
  newDayTitle.value = day?.title || "";
  newDayDate.value = day?.date || "";
  newDayNotes.value = day?.notes || "";
  dayTitleField.hidden = !currentItineraryPremium;
  dayDateField.hidden = !currentItineraryPremium;
  dayPlannerStatus.textContent = currentItineraryPremium
    ? "Add a custom title, date, and activity notes."
    : "Free trips can include up to three days. Day titles are assigned automatically.";
  dayPlannerModal.hidden = false;
}

function createItineraryDayCard(day) {
  const card = document.createElement("li");
  card.className = "day-card";

  const header = document.createElement("div");
  header.className = "day-card-header";
  const title = document.createElement("h4");
  title.className = "day-card-title";
  title.textContent = day.title;
  const date = document.createElement("span");
  date.className = "day-card-date";
  date.textContent = day.date
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })
      .format(new Date(`${day.date}T12:00:00`))
    : "No date";
  header.append(title, date);
  card.append(header);

  const notes = document.createElement("p");
  notes.className = "day-card-notes";
  notes.textContent = day.notes || "No activities or notes added yet.";
  card.append(notes);

  const items = document.createElement("ul");
  items.className = "day-item-list";
  day.items.forEach((item) => {
    const row = document.createElement("li");
    row.className = "day-item";

    const itemMain = document.createElement("div");
    itemMain.className = "day-item-main";
    const itemTitle = document.createElement("strong");
    itemTitle.className = "day-item-title";
    itemTitle.textContent = item.title;
    const itemMeta = document.createElement("span");
    itemMeta.className = "day-item-meta";
    itemMeta.textContent = [item.time, item.location].filter(Boolean).join(" · ");
    itemMain.append(itemTitle);
    if (itemMeta.textContent) itemMain.append(itemMeta);
    row.append(itemMain);

    if (item.notes) {
      const itemNotes = document.createElement("p");
      itemNotes.className = "day-item-notes";
      itemNotes.textContent = item.notes;
      row.append(itemNotes);
    }

    const itemActions = document.createElement("div");
    itemActions.className = "day-item-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${item.title}`);
    edit.dataset.itemAction = "edit";
    edit.dataset.dayId = day.id;
    edit.dataset.itemId = item.id;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${item.title}`);
    remove.dataset.itemAction = "delete";
    remove.dataset.dayId = day.id;
    remove.dataset.itemId = item.id;
    itemActions.append(edit, remove);
    row.append(itemActions);
    items.append(row);
  });
  card.append(items);

  const addItem = document.createElement("button");
  addItem.type = "button";
  addItem.className = "day-item-add";
  addItem.textContent = "+ Add activity";
  addItem.dataset.itemAction = "add";
  addItem.dataset.dayId = day.id;
  card.append(addItem);

  if (currentItineraryPremium) {
    const actions = document.createElement("div");
    actions.className = "day-card-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${day.title}`);
    edit.dataset.dayAction = "edit";
    edit.dataset.dayId = day.id;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${day.title}`);
    remove.dataset.dayAction = "delete";
    remove.dataset.dayId = day.id;
    actions.append(edit, remove);
    card.append(actions);
  }
  return card;
}

async function renderTripItineraryDays() {
  const request = ++itineraryDaysRenderRequest;
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId) {
    currentItineraryPremium = false;
    itineraryDaysContainer.hidden = true;
    itineraryDaysList.replaceChildren();
    addDayButton.disabled = true;
    return;
  }

  itineraryDaysContainer.hidden = false;
  addDayButton.disabled = true;
  itineraryDaysStatus.textContent = "Loading itinerary days...";
  let days;
  try {
    days = getTripItineraryDays(tripId);
  } catch (error) {
    console.error("Could not load itinerary days.", error);
    itineraryDaysList.replaceChildren();
    itineraryDaysStatus.textContent = "Itinerary days could not be loaded. Check this device's saved data.";
    dayLimitMessage.textContent = "";
    return;
  }

  let isPremium = false;
  let premiumStatusVerified = false;
  try {
    isPremium = await getItineraryPremiumStatus();
    premiumStatusVerified = true;
  } catch (error) {
    console.error("Could not verify Premium status for itinerary days.", error);
  }
  if (request !== itineraryDaysRenderRequest || tripId !== getActiveItineraryNotesTripId()) return;

  currentItineraryPremium = isPremium && premiumStatusVerified;
  dayLimitMessage.textContent = getTripItineraryDayLimitMessage(tripId, currentItineraryPremium);
  addDayButton.textContent = currentItineraryPremium
    ? `Add a day (${days.length} planned)`
    : `Add a day (${days.length}/${FREE_TIER_MAX_DAYS})`;
  addDayButton.disabled = !currentItineraryPremium && days.length >= FREE_TIER_MAX_DAYS;
  itineraryDaysList.replaceChildren(...days.map(createItineraryDayCard));
  itineraryDaysStatus.textContent = premiumStatusVerified
    ? days.length
      ? `${days.length} itinerary day${days.length === 1 ? "" : "s"} saved for this trip.`
      : "No days planned yet. Add your first day."
    : "Premium status could not be verified. Free itinerary features are available.";
}

addDayButton.addEventListener("click", () => openDayPlanner());

dayPlannerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId) {
    dayPlannerStatus.textContent = "Save or select a trip before adding itinerary days.";
    return;
  }
  const wasEditing = Boolean(editingItineraryDayId);
  saveDayButton.disabled = true;
  dayPlannerStatus.textContent = "Saving itinerary day...";
  try {
    if (wasEditing) {
      const updated = await editTripItineraryDay(tripId, editingItineraryDayId, {
        title: newDayTitle.value.trim(),
        date: newDayDate.value || null,
        notes: newDayNotes.value.trim()
      });
      if (!updated) throw new Error("This itinerary day is no longer available.");
    } else {
      await addTripItineraryDay(tripId, {
        title: newDayTitle.value.trim(),
        date: newDayDate.value || null,
        notes: newDayNotes.value.trim()
      });
    }
    closeDayPlanner();
    await renderTripItineraryDays();
    showToast(wasEditing ? "Itinerary day updated." : "Day added to your itinerary.");
  } catch (error) {
    console.error("Could not save the itinerary day.", error);
    dayPlannerStatus.textContent = error.message || "Could not save this day. Try again.";
  } finally {
    saveDayButton.disabled = false;
  }
});

dayPlannerModal.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-day-planner]")) closeDayPlanner();
});

itineraryItemModal.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-itinerary-item]")) closeItineraryItemPlanner();
});

itineraryItemForm.addEventListener("submit", saveItineraryItem);

itineraryDaysList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-day-action]");
  const itemButton = event.target.closest("[data-item-action]");
  if (!button && !itemButton) return;
  const tripId = getActiveItineraryNotesTripId();
  if (!tripId) return;

  if (itemButton) {
    let day;
    try {
      day = getTripItineraryDays(tripId).find((item) => item.id === itemButton.dataset.dayId);
    } catch (error) {
      console.error("Could not read itinerary activities.", error);
      itineraryDaysStatus.textContent = "Itinerary activities could not be loaded.";
      return;
    }
    if (!day) return;
    if (itemButton.dataset.itemAction === "add") {
      openItineraryItemPlanner(day.id);
      return;
    }
    const item = day.items.find((entry) => entry.id === itemButton.dataset.itemId);
    if (!item) return;
    if (itemButton.dataset.itemAction === "edit") {
      openItineraryItemPlanner(day.id, item);
      return;
    }
    if (itemButton.dataset.itemAction === "delete") {
      if (!window.confirm(`Delete "${item.title}" from ${day.title}?`)) return;
      day.items = day.items.filter((entry) => entry.id !== item.id);
      try {
        const days = getTripItineraryDays(tripId);
        const dayIndex = days.findIndex((entry) => entry.id === day.id);
        if (dayIndex < 0) return;
        days[dayIndex].items = day.items;
        persistTripItineraryDays(tripId, days);
        await renderTripItineraryDays();
        showToast("Itinerary activity deleted.");
      } catch (error) {
        console.error("Could not delete the itinerary activity.", error);
        itineraryDaysStatus.textContent = "Could not delete this activity.";
      }
    }
    return;
  }
  let day;
  try {
    day = getTripItineraryDays(tripId).find((item) => item.id === button.dataset.dayId);
  } catch (error) {
    console.error("Could not read the selected itinerary day.", error);
    itineraryDaysStatus.textContent = "Itinerary days could not be loaded. Check this device's saved data.";
    return;
  }
  if (!day) return;
  if (button.dataset.dayAction === "edit") {
    try {
      if (!await getItineraryPremiumStatus()) {
        throw new Error("Editing itinerary days is a Premium feature.");
      }
      currentItineraryPremium = true;
      openDayPlanner(day);
    } catch (error) {
      console.error("Could not verify Premium access for editing an itinerary day.", error);
      itineraryDaysStatus.textContent = error.message || "Could not verify Premium status. Try again.";
    }
    return;
  }
  if (button.dataset.dayAction === "delete") {
    if (!window.confirm(`Delete "${day.title}" from this trip itinerary?`)) return;
    try {
      if (await deleteTripItineraryDay(tripId, day.id)) {
        await renderTripItineraryDays();
        showToast("Itinerary day deleted.");
      }
    } catch (error) {
      console.error("Could not delete the itinerary day.", error);
      itineraryDaysStatus.textContent = error.message || "Could not delete this day. Try again.";
    }
  }
});

window.renderTripItineraryDays = renderTripItineraryDays;
window.getTripItineraryDays = getTripItineraryDays;
window.addTripItineraryDay = addTripItineraryDay;
window.editTripItineraryDay = editTripItineraryDay;
window.deleteTripItineraryDay = deleteTripItineraryDay;
window.getTripItineraryDayCount = getTripItineraryDayCount;
window.getTripItineraryDayLimitMessage = getTripItineraryDayLimitMessage;
window.getTripItineraryData = getTripItineraryData;
window.renderTripItineraryDays();