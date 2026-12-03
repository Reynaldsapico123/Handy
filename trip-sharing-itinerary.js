(() => {
  const maximumDays = 60;
  const maximumActivities = 200;
  const maximumPayloadLength = 100000;

  function isValidDate(value) {
    if (!value) return true;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function validateDays(days) {
    if (!Array.isArray(days) || days.length > maximumDays) {
      throw new Error(`Shared itineraries can include up to ${maximumDays} days.`);
    }

    let activityCount = 0;
    return days.map((day) => {
      if (
        !day
        || typeof day.title !== "string"
        || day.title.length > 80
        || typeof day.date !== "string"
        || !isValidDate(day.date)
        || typeof day.notes !== "string"
        || day.notes.length > 2000
        || !Array.isArray(day.items)
      ) throw new Error("Shared itinerary day is invalid.");

      activityCount += day.items.length;
      if (activityCount > maximumActivities) {
        throw new Error(`Shared itineraries can include up to ${maximumActivities} activities.`);
      }

      const items = day.items.map((item) => {
        if (
          !item
          || typeof item.title !== "string"
          || !item.title.trim()
          || item.title.length > 80
          || typeof item.time !== "string"
          || (item.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time))
          || typeof item.location !== "string"
          || item.location.length > 100
          || typeof item.notes !== "string"
          || item.notes.length > 500
        ) throw new Error("Shared itinerary activity is invalid.");
        return {
          title: item.title,
          time: item.time,
          location: item.location,
          notes: item.notes
        };
      });

      return {
        title: day.title,
        date: day.date,
        notes: day.notes,
        items
      };
    });
  }

  window.createHandySecureTripState = (summary, tripId, includeNotes) => {
    if (typeof includeNotes !== "boolean" || typeof window.getTripItineraryDays !== "function") {
      throw new Error("Trip itinerary sharing is unavailable.");
    }
    const days = window.getTripItineraryDays(tripId).map((day) => ({
      title: day.title,
      date: day.date || "",
      notes: includeNotes ? day.notes : "",
      items: day.items.map((item) => ({
        title: item.title,
        time: item.time || "",
        location: item.location,
        notes: includeNotes ? item.notes : ""
      }))
    }));
    const state = { ...summary, days: validateDays(days) };
    if (JSON.stringify(state).length > maximumPayloadLength) {
      throw new Error("Shared trip is too large. Shorten itinerary notes and try again.");
    }
    return state;
  };

  window.validateHandySharedTripItinerary = (payload) => {
    if (!payload || typeof payload !== "object") {
      throw new Error("Shared trip itinerary is invalid.");
    }
    payload.days = validateDays(payload.days === undefined ? [] : payload.days);
    return payload;
  };

  window.renderHandySharedTripItinerary = (payload) => {
    const card = document.querySelector("#sharedTripView .shared-trip-card");
    let section = document.querySelector("#sharedTripItinerary");
    if (!section) {
      section = document.createElement("section");
      section.id = "sharedTripItinerary";
      section.setAttribute("aria-labelledby", "sharedTripItineraryHeading");
      const heading = document.createElement("h3");
      heading.id = "sharedTripItineraryHeading";
      heading.textContent = "Itinerary days";
      const daysList = document.createElement("ol");
      daysList.id = "sharedTripDays";
      daysList.className = "shared-trip-timeline";
      section.append(heading, daysList);
      card.insertBefore(section, document.querySelector("#closeSharedTrip"));
    }

    const daysList = section.querySelector("#sharedTripDays");
    daysList.replaceChildren();
    section.hidden = payload.days.length === 0;
    payload.days.forEach((day) => {
      const dayItem = document.createElement("li");
      const dayHeading = document.createElement("h4");
      dayHeading.textContent = day.title;
      dayItem.append(dayHeading);

      if (day.date) {
        const date = document.createElement("p");
        date.textContent = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })
          .format(new Date(`${day.date}T12:00:00`));
        dayItem.append(date);
      }
      if (day.notes) {
        const notes = document.createElement("p");
        notes.textContent = day.notes;
        dayItem.append(notes);
      }

      const activities = document.createElement("ul");
      day.items.forEach((activity) => {
        const activityItem = document.createElement("li");
        const title = document.createElement("strong");
        title.textContent = [activity.time, activity.title].filter(Boolean).join(" · ");
        activityItem.append(title);
        if (activity.location) {
          const location = document.createElement("p");
          location.textContent = `Location: ${activity.location}`;
          activityItem.append(location);
        }
        if (activity.notes) {
          const activityNotes = document.createElement("p");
          activityNotes.textContent = activity.notes;
          activityItem.append(activityNotes);
        }
        activities.append(activityItem);
      });
      if (day.items.length) dayItem.append(activities);
      dayItem.className = "shared-trip-day";
      daysList.append(dayItem);
    });
  };
})();
