//go:build wasip1

// Tiptoe Magpie's worker. Each action is a function the screen runs by name
// (the manifest's actions); host.go is the SDK's helper. The rules are in
// rules.go, and what is kept in shared_records.go.
//
// The screen says what a person reads: a refusal here is for whoever works on it.
package main

import (
	"encoding/json"
	"errors"
)

const longest = 700_000 // letters of steering: half an hour of a hand that never rests

// act runs an action for a person with an account, and answers what it does.
func act(input any, does func(person string) (any, error)) int32 {
	from := readTold()
	if from.Person == nil {
		return fail("Records are kept for people with an account.")
	}
	if len(from.Input) > 0 && json.Unmarshal(from.Input, input) != nil {
		return fail("The input isn't as this action takes it.")
	}
	answer, err := does(from.Person.ID)
	if err != nil {
		println(err.Error())
		return fail("The records couldn't be reached.")
	}
	return output(answer)
}

// open makes this the person's screen that goes on, and gives it what it starts from.
//
//go:wasmexport open
func open() int32 {
	return act(&struct{}{}, func(person string) (any, error) { return openScreen(person) })
}

// look reads the records again. It is in the manifest's reads.
//
//go:wasmexport look
func look() int32 {
	asked := struct{ Screen string }{}
	return act(&asked, func(person string) (any, error) { return readRecords(person, asked.Screen) })
}

// today gives a ticket for the sky that is everyone's today.
//
//go:wasmexport today
func todays() int32 {
	return act(&struct{}{}, func(person string) (any, error) { return dayTicket(person) })
}

// keep keeps a run in the middle, to go on with on any screen.
//
//go:wasmexport keep
func keep() int32 {
	asked := struct {
		Screen string
		going
	}{}
	return act(&asked, func(person string) (any, error) {
		if len(asked.Turns) > longest || asked.Ticks < 0 || asked.Ticks > mostTicks || asked.Level < 0 || asked.Level > full {
			return map[string]any{"kept": false}, nil
		}
		return map[string]any{"kept": true}, keepGoing(person, asked.Screen, asked.going)
	})
}

// finish plays a run again and keeps the height that comes out. It takes no
// score: steering that doesn't end a run, or a ticket not the person's, keeps nothing.
//
//go:wasmexport finish
func finish() int32 {
	asked := struct {
		Screen string
		Ticket string
		Level  int
		Turns  string
	}{}
	return act(&asked, func(person string) (any, error) {
		no := map[string]any{"kept": false}
		seed, day, before, err := ticketSeed(person, asked.Ticket)
		if errors.Is(err, errTicket) {
			return no, nil
		}
		if err != nil {
			return nil, err
		}
		given := []ticket{}
		if !before {
			if len(asked.Turns) > longest || asked.Level < 0 || asked.Level > full || (day != "" && asked.Level != full) {
				return no, nil
			}
			run, can := replay(seed, asked.Level, asked.Turns)
			if !can {
				return no, nil
			}
			came := result{score: run.score(), level: run.learned(), from: asked.Level}
			if given, err = keepResult(person, asked.Ticket, day, came); err != nil {
				return nil, err
			}
		}
		now, err := readRecords(person, asked.Screen)
		now.Tickets = given
		return map[string]any{"kept": true, "records": now}, err
	})
}

// name leaves the person's name out of the rankings, or puts it back.
//
//go:wasmexport name
func name() int32 {
	asked := struct {
		Screen string
		Out    bool
	}{}
	return act(&asked, func(person string) (any, error) {
		if err := leaveNameOut(person, asked.Out); err != nil {
			return nil, err
		}
		return readRecords(person, asked.Screen)
	})
}

// clear deletes the person's own results.
//
//go:wasmexport clear
func clearAll() int32 {
	asked := struct{ Screen string }{}
	return act(&asked, func(person string) (any, error) {
		if err := clearRecords(person); err != nil {
			return nil, err
		}
		return readRecords(person, asked.Screen)
	})
}

func main() {}
