package main

// Shared by games, with nothing of this one in it: which week and which day a result counts for.

import "time"

// weekOf names a week by its Monday, in UTC: "2026-12-21".
func weekOf(now time.Time) string {
	now = now.UTC()
	return now.AddDate(0, 0, -(int(now.Weekday())+6)%7).Format(time.DateOnly)
}

// dayOf names a day, in UTC: "2026-12-23".
func dayOf(now time.Time) string { return now.UTC().Format(time.DateOnly) }
