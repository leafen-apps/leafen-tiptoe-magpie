//go:build wasip1

package main

// Shared by games, with nothing of this one in it: a person's records, the
// week's ranking, the day's seed that everyone plays, what all add up to in a
// week, and the run a person is in the middle of; kept in data/1.sql's tables.
//
// A run is played on a ticket, which carries the seed the worker chose for it.
// A screen has a few in hand, so that the next run starts at once and one can
// be played while the connection is gone. A ticket is good for one result.

import (
	"encoding/json"
	"errors"
	"math/rand/v2"
	"strconv"
	"time"
)

const (
	ticketsInHand = 5  // what a screen is given as it opens
	ticketsKept   = 50 // of one person's, on all their screens; the oldest go first
	resultsKept   = 10
	ranked        = 10
)

type ticket struct {
	Ticket string `json:"ticket"`
	Seed   uint32 `json:"seed"`
	Day    string `json:"day,omitempty"` // for the day's seed
}

// going is a run left in the middle, to go on with on any screen.
type going struct {
	Ticket string `json:"ticket"`
	Seed   uint32 `json:"seed"`
	Day    string `json:"day"`
	Level  int    `json:"level"`
	Ticks  int    `json:"ticks"`
	Turns  string `json:"turns"`
}

// result is what a checked run came to.
type result struct {
	score int
	from  int // how far its person had learned as it began: what it was made for
	level int // and with it
}

type today struct {
	Day       string  `json:"day"`
	Mine      *placed `json:"mine"`
	First     *placed `json:"first"`
	Many      int     `json:"many"`      // how many tried it
	Yesterday *placed `json:"yesterday"` // one's own
	Then      *placed `json:"then"`      // yesterday's first
}

type placed struct {
	Place int    `json:"place"`
	Name  string `json:"name"` // "" for one who left it out, or whom the reader can't be told
	Score int    `json:"score"`
	Mine  bool   `json:"mine"`
}

type records struct {
	Best      int      `json:"best"`
	Runs      int      `json:"runs"`
	Level     int      `json:"level"`
	Last      []int    `json:"last"` // the newest first
	Nameless  bool     `json:"nameless"`
	Week      []placed `json:"week"`
	Mine      *placed  `json:"mine"`      // one's own place this week
	Elsewhere bool     `json:"elsewhere"` // another screen of theirs was opened later
	Together  int      `json:"together"`  // all scores of the week, everyone's
	Today     today    `json:"today"`
	Going     *going   `json:"going,omitempty"` // as a screen opens
	Tickets   []ticket `json:"tickets,omitempty"`
	Screen    string   `json:"screen,omitempty"`
}

var errTicket = errors.New("no such ticket")

// randomName is unlike any other. Its numbers are ChaCha8's, begun anew in each
// run from the system's own chance; crypto/rand would make the worker a
// third of a megabyte larger, and a name here opens nothing to anyone but its person.
func randomName() string {
	return strconv.FormatUint(rand.Uint64(), 36) + "-" + strconv.FormatUint(rand.Uint64(), 36)
}

// openScreen makes the person's newest screen the one that goes on, and gives it tickets.
func openScreen(person string) (records, error) {
	screen := randomName()
	steps := []sqlStep{sqlExec(`INSERT INTO players (person, screen) VALUES (?, ?)
		ON CONFLICT (person) DO UPDATE SET screen = excluded.screen`, person, screen)}
	given, more := newTickets(person, ticketsInHand)
	if _, err := sqlBatch(append(steps, more...)...); err != nil {
		return records{}, err
	}
	now, err := readRecords(person, screen)
	if err != nil {
		return now, err
	}
	now.Screen, now.Tickets = screen, given
	now.Going, err = readGoing(person)
	return now, err
}

// readGoing reads the run left in the middle, or none.
func readGoing(person string) (*going, error) {
	found, err := rows(`SELECT g.ticket, t.seed, t.day, g.level, g.ticks, g.turns FROM going g
		JOIN tickets t ON t.ticket = g.ticket AND t.person = g.person WHERE g.person = ?`, person)
	if err != nil || len(found) == 0 {
		return nil, err
	}
	left := going{}
	for index, into := range []any{&left.Ticket, &left.Seed, &left.Day, &left.Level, &left.Ticks, &left.Turns} {
		_ = json.Unmarshal(found[0][index], into)
	}
	return &left, nil
}

// keepGoing keeps how far a run got, from the screen that goes on alone; an
// earlier moment of the same run never takes a later one's place. With no
// ticks the run is given up.
func keepGoing(person, screen string, now going) error {
	if now.Ticks == 0 {
		return exec(`DELETE FROM going WHERE person = ?1 AND ticket = ?2
			AND EXISTS (SELECT 1 FROM players WHERE person = ?1 AND screen = ?3)`, person, now.Ticket, screen)
	}
	return exec(`INSERT INTO going (person, ticket, level, ticks, turns)
		SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM players WHERE person = ?1 AND screen = ?6)
			AND EXISTS (SELECT 1 FROM tickets WHERE ticket = ?2 AND person = ?1)
		ON CONFLICT (person) DO UPDATE SET ticket = excluded.ticket, level = excluded.level, ticks = excluded.ticks, turns = excluded.turns
			WHERE going.ticket <> excluded.ticket OR going.ticks < excluded.ticks`,
		person, now.Ticket, now.Level, now.Ticks, now.Turns, screen)
}

// dayTicket gives a ticket for the seed that is everyone's today.
func dayTicket(person string) (ticket, error) {
	day := dayOf(time.Now())
	each := ticket{Ticket: randomName(), Day: day}
	if _, err := sqlBatch(
		sqlExec(`INSERT INTO days (day, seed) VALUES (?, ?) ON CONFLICT DO NOTHING`, day, rand.Uint32()),
		sqlExec(`DELETE FROM days WHERE day < ?`, dayOf(time.Now().AddDate(0, 0, -7))),
		sqlExec(`INSERT INTO tickets (ticket, person, seed, day) SELECT ?, ?, seed, day FROM days WHERE day = ?`, each.Ticket, person, day),
		trimTickets(person),
	); err != nil {
		return each, err
	}
	found, err := rows(`SELECT seed FROM days WHERE day = ?`, day)
	if err == nil && len(found) == 1 {
		_ = json.Unmarshal(found[0][0], &each.Seed)
	}
	return each, err
}

func newTickets(person string, count int) ([]ticket, []sqlStep) {
	given, steps := []ticket{}, []sqlStep{}
	for range count {
		each := ticket{Ticket: randomName(), Seed: rand.Uint32()}
		given = append(given, each)
		steps = append(steps, sqlExec(`INSERT INTO tickets (ticket, person, seed) VALUES (?, ?, ?)`, each.Ticket, person, each.Seed))
	}
	return given, append(steps, trimTickets(person))
}

func trimTickets(person string) sqlStep {
	return sqlExec(`DELETE FROM tickets WHERE person = ?1 AND id NOT IN (SELECT id FROM tickets WHERE person = ?1 ORDER BY id DESC LIMIT ?2)
		AND ticket NOT IN (SELECT ticket FROM going WHERE person = ?1)`, person, ticketsKept)
}

// ticketSeed reads the seed of a ticket not used yet; kept says that the
// result it was for is here already, where the same one is sent again.
func ticketSeed(person, name string) (seed uint32, day string, kept bool, err error) {
	found, err := rows(`SELECT seed, 0, day FROM tickets WHERE ticket = ?1 AND person = ?2
		UNION ALL SELECT 0, 1, '' FROM results WHERE ticket = ?1 AND person = ?2`, name, person)
	if err != nil {
		return 0, "", false, err
	}
	if len(found) == 0 {
		return 0, "", false, errTicket
	}
	was := 0
	_ = json.Unmarshal(found[0][0], &seed)
	_ = json.Unmarshal(found[0][1], &was)
	_ = json.Unmarshal(found[0][2], &day)
	return seed, day, was == 1, nil
}

// keepResult keeps a checked result, once for its ticket, and gives a new ticket for it.
func keepResult(person, name, day string, came result) ([]ticket, error) {
	known := 0
	if found, err := rows(`SELECT level FROM players WHERE person = ?`, person); err != nil {
		return nil, err
	} else if len(found) == 1 {
		_ = json.Unmarshal(found[0][0], &known)
	}
	week := weekOf(time.Now())
	steps := []sqlStep{
		sqlExec(`DELETE FROM tickets WHERE ticket = ? AND person = ?`, name, person).changing(1),
		sqlExec(`DELETE FROM going WHERE person = ? AND ticket = ?`, person, name),
		sqlExec(`INSERT INTO results (ticket, person, score) VALUES (?, ?, ?)`, name, person, came.score),
		sqlExec(`DELETE FROM results WHERE person = ? AND id NOT IN
			(SELECT id FROM results WHERE person = ? ORDER BY id DESC LIMIT ?)`, person, person, resultsKept),
		sqlExec(`INSERT INTO players (person, best, runs, level) VALUES (?, ?, 1, ?)
			ON CONFLICT (person) DO UPDATE SET best = max(best, excluded.best), runs = runs + 1, level = max(level, excluded.level)`, person, came.score, came.level),
		sqlExec(`DELETE FROM weeks WHERE week < ?`, week),
		sqlExec(`DELETE FROM together WHERE week < ?`, week),
		sqlExec(`INSERT INTO together (week, total) VALUES (?, ?) ON CONFLICT (week) DO UPDATE SET total = total + excluded.total`, week, came.score),
	}
	// The first run ends early and is in no ranking, nor is one made easier than its person needs.
	if came.score > 0 && came.from > 0 && came.from >= known {
		steps = append(steps, sqlExec(`INSERT INTO weeks (week, person, score) VALUES (?, ?, ?)
			ON CONFLICT (week, person) DO UPDATE SET score = max(score, excluded.score)`, week, person, came.score))
	}
	// A run on the day's seed that ends after midnight still counts for its day, the day after.
	now, before := dayOf(time.Now()), dayOf(time.Now().AddDate(0, 0, -1))
	if came.score > 0 && day >= before && day <= now {
		steps = append(steps, sqlExec(`INSERT INTO day_scores (day, person, score) VALUES (?, ?, ?)
			ON CONFLICT (day, person) DO UPDATE SET score = max(score, excluded.score)`, day, person, came.score),
			sqlExec(`DELETE FROM day_scores WHERE day < ?`, before))
	}
	given, more := []ticket{}, []sqlStep{}
	if day == "" {
		given, more = newTickets(person, 1)
	}
	_, err := sqlBatch(append(steps, more...)...)
	return given, err
}

func leaveNameOut(person string, out bool) error {
	nameless := 0 // the app's data has whole numbers, no yes and no
	if out {
		nameless = 1
	}
	return exec(`INSERT INTO players (person, nameless) VALUES (?, ?)
		ON CONFLICT (person) DO UPDATE SET nameless = excluded.nameless`, person, nameless)
}

// clearRecords deletes all the person's results; whether their name is shown stays as they set it.
func clearRecords(person string) error {
	_, err := sqlBatch(
		sqlExec(`DELETE FROM results WHERE person = ?`, person),
		sqlExec(`DELETE FROM weeks WHERE person = ?`, person),
		sqlExec(`DELETE FROM day_scores WHERE person = ?`, person),
		sqlExec(`DELETE FROM going WHERE person = ?`, person),
		sqlExec(`UPDATE players SET best = 0, runs = 0 WHERE person = ?`, person),
	)
	return err
}

func readRecords(person, screen string) (records, error) {
	now := records{Last: []int{}, Week: []placed{}}
	found, err := rows(`SELECT best, runs, nameless, screen, level FROM players WHERE person = ?`, person)
	if err != nil {
		return now, err
	}
	if len(found) == 1 {
		nameless, latest := 0, ""
		_ = json.Unmarshal(found[0][0], &now.Best)
		_ = json.Unmarshal(found[0][1], &now.Runs)
		_ = json.Unmarshal(found[0][2], &nameless)
		_ = json.Unmarshal(found[0][3], &latest)
		_ = json.Unmarshal(found[0][4], &now.Level)
		now.Nameless, now.Elsewhere = nameless == 1, latest != screen
	}
	if found, err = rows(`SELECT score FROM results WHERE person = ? ORDER BY id DESC`, person); err != nil {
		return now, err
	}
	for _, row := range found {
		score := 0
		_ = json.Unmarshal(row[0], &score)
		now.Last = append(now.Last, score)
	}
	if found, err = rows(`SELECT total FROM together WHERE week = ?`, weekOf(time.Now())); err != nil {
		return now, err
	}
	if len(found) == 1 {
		_ = json.Unmarshal(found[0][0], &now.Together)
	}
	if now.Week, now.Mine, _, err = readPlaces(`SELECT person, score FROM weeks WHERE week = ?1`, weekOf(time.Now()), person, ranked); err != nil {
		return now, err
	}
	now.Today, err = readToday(person)
	return now, err
}

func readToday(person string) (today, error) {
	now := today{Day: dayOf(time.Now())}
	const scores = `SELECT person, score FROM day_scores WHERE day = ?1`
	first, mine, many, err := readPlaces(scores, now.Day, person, 1)
	if err != nil {
		return now, err
	}
	now.Mine, now.Many = mine, many
	if len(first) > 0 {
		now.First = &first[0]
	}
	first, now.Yesterday, _, err = readPlaces(scores, dayOf(time.Now().AddDate(0, 0, -1)), person, 1)
	if err == nil && len(first) > 0 {
		now.Then = &first[0]
	}
	return now, err
}

// readPlaces ranks what scores selects for a time: the first few, the person's
// own place and how many there are. Those with the same score share a place.
func readPlaces(scores, when, person string, few int) ([]placed, *placed, int, error) {
	list, own := []placed{}, (*placed)(nil)
	found, err := rows(`SELECT place, w.person, score, coalesce(nameless, 0), first, many FROM (
			SELECT person, score, rank() OVER (ORDER BY score DESC) AS place,
				row_number() OVER (ORDER BY score DESC, person) AS first, count(*) OVER () AS many
			FROM (`+scores+`)) w LEFT JOIN players p ON p.person = w.person
		WHERE first <= ?2 OR w.person = ?3 ORDER BY first`, when, few, person)
	if err != nil {
		return list, own, 0, err
	}
	people, many := []string{}, 0
	for _, row := range found {
		each, who, nameless, first := placed{}, "", 0, 0
		for index, into := range []any{&each.Place, &who, &each.Score, &nameless, &first, &many} {
			_ = json.Unmarshal(row[index], into)
		}
		if nameless == 0 {
			each.Name = who // its ID, till the names are read below
			people = append(people, who)
		}
		if each.Mine = who == person; each.Mine {
			mine := each
			own = &mine
		}
		if first <= few {
			list = append(list, each)
		}
	}
	names := map[string]string{}
	if len(people) > 0 {
		if names, err = peopleNames(people...); err != nil {
			return list, own, many, err
		}
	}
	for index := range list {
		list[index].Name = names[list[index].Name]
	}
	if own != nil {
		own.Name = names[own.Name]
	}
	return list, own, many, nil
}
