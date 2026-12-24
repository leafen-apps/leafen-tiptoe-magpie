package main

import (
	"encoding/json"
	"os"
	"testing"
	"time"
)

func (r *run) sum() int {
	all := 0
	for _, each := range []int{r.x, r.y, r.vx, r.vy, r.ground, r.peak, r.links, r.soar, r.dizzy, r.made, int(r.random), r.landings, r.tips, r.clings} {
		all = (all*31 + each) % 1000000007
	}
	return all
}

func TestRecordedRuns(t *testing.T) {
	data, err := os.ReadFile("../tests/runs.json")
	if err != nil {
		t.Fatal(err)
	}
	kept := []struct {
		Name  string
		Seed  uint32
		Level int
		Turns string
		Out   struct{ Score, Ticks, Sum, Soars, Learned int }
	}{}
	if err := json.Unmarshal(data, &kept); err != nil {
		t.Fatal(err)
	}
	for _, each := range kept {
		run, can := replay(each.Seed, each.Level, each.Turns)
		if !can {
			t.Errorf("%s: refused", each.Name)
			continue
		}
		if run.score() != each.Out.Score || run.tick != each.Out.Ticks || run.sum() != each.Out.Sum || run.soars != each.Out.Soars || run.learned() != each.Out.Learned {
			t.Errorf("%s: %d m, %d ticks, sum %d; wanted %+v", each.Name, run.score(), run.tick, run.sum(), each.Out)
		}
	}
}

func TestNoHandCouldHave(t *testing.T) {
	for _, turns := range []string{"5", "Q", "3Q", "5A0B", "5A5A", "5h", "-5A", "5A 5B", "9999999A", "999999A"} {
		if _, can := replay(1, full, turns); can {
			t.Errorf("%q was taken", turns)
		}
	}
	if _, can := replay(1, full, "5A5B"); !can {
		t.Error("5A5B was refused")
	}
}

func TestLongestRunIsQuick(t *testing.T) {
	began := time.Now()
	run, can := replay(3, 0, "") // the first run has no mist: with no hand it goes on till the end of all runs
	if !can || run.tick != mostTicks {
		t.Fatalf("it ended at %d", run.tick)
	}
	if took := time.Since(began); took > 2*time.Second {
		t.Errorf("it took %v", took)
	}
}
