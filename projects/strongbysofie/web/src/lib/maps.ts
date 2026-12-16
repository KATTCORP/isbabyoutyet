import type { CourseVenue } from "@strongbysofie/backend/src/courses";

/** "Malmö Muay Thai, Barkgatan 9, Malmö": a venue on one line. */
export function venueLine(venue: CourseVenue) {
  return `${venue.name}, ${venue.address}, ${venue.city}`;
}

/**
 * A Google Maps search link for a venue. Every design links addresses
 * through this, so they all open the same place.
 * https://developers.google.com/maps/documentation/urls/get-started#search-action
 */
export function googleMapsUrl(venue: CourseVenue) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueLine(venue))}`;
}
