package main

// The rules, as ui/rules.js has them: whole numbers only, a hundredth of a step
// on a field 360 wide, y upwards, one tick at a time. tests/runs.json checks
// both; what each number is for is said there.

const (
	fieldWide = 36000
	metre     = 1000
	gravity   = 45
	hop       = 1220
	tipLow    = 1310
	tipTop    = 1410
	drumHop   = 2060
	stompHop  = 1500
	caughtHop = 2000
	soarSpeed = 2300
	soaring   = 32
	grasp     = 1100
	sureHops  = 9
	linksOne  = 3
	fastest   = 580
	push      = 95
	turnSteps = 16
	eye       = 34000
	drop      = 2500
	ahead     = 110000
	full      = 4
	regrows   = 170
	mostTicks = 60 * 60 * 30
	learnedAt = 240 * metre
	bridge    = 1000 * metre
	sooner    = 600 * metre
	spans     = 9000
)

const (
	still = iota
	leaf
	kite
	drum
	stone
	cloud
)

const (
	resting = iota
	plain
	leaves
	kites
	big
	wind
	storm
	tiny
	span
)

type footing struct {
	kind, x, y, wide, sway, speed, phase, gone int
	tipped                                     bool
}

type stretch struct {
	kind, also, from, to, way int
	lesson                    bool
}

type part struct{ level, from int }

type run struct {
	making, lessons                                  int
	parts                                            []part
	bridges                                          []int
	level, tick, x, y, vx, vy                        int
	random                                           uint32
	ground, peak, links, soar, dizzy, kites, shelter int
	ended, mother                                    bool
	footings                                         []footing
	stretches                                        []stretch
	made, next, lastX, lastY                         int
	bag                                              []int
	tips, clings, soars, landings                    int
}

func between(from, to, at, start, end int) int {
	if at <= start {
		return from
	}
	if at >= end {
		return to
	}
	return from + (to-from)*(at-start)/(end-start)
}

func apart(a, b int) int {
	d := (a - b) % fieldWide
	if d > fieldWide/2 {
		d -= fieldWide
	}
	if d < -fieldWide/2 {
		d += fieldWide
	}
	return d
}

func size(n int) int { return max(n, -n) }

func reaches(wide int) (int, int, int) {
	return wide * 38 / 100, wide/2 + min(1400, wide*26/100), wide/2 + 2600
}

func bridgeOf(level int) int {
	if level < full {
		return sooner
	}
	return bridge
}

func newRun(seed uint32, level int) *run {
	r := &run{level: level, random: seed, x: fieldWide / 2, vy: hop, ground: -14000, lastX: fieldWide / 2, mother: true, making: level, parts: []part{{level, 0}}}
	r.put(still, fieldWide/2, 0, 12000, 0, 0)
	r.begin()
	r.make()
	return r
}

func (r *run) chance(below int) int {
	r.random += 0x6D2B79F5
	t := r.random
	t = (t ^ t>>15) * (t | 1)
	t ^= t + (t^t>>7)*(t|61)
	return int((t ^ t>>14) % uint32(below))
}

func (r *run) put(kind, x, y, wide, sway, speed int) {
	each := footing{kind: kind, x: x, y: y, wide: wide, sway: sway, speed: speed}
	r.made++
	if sway > 0 {
		each.phase = r.chance(4096)
	}
	// A storm cloud never hangs right under what comes next: it goes to the other side.
	if last := len(r.footings) - 1; last >= 0 && kind != cloud {
		over := &r.footings[last]
		if d := apart(x, over.x); over.kind == cloud && y-over.y < 7000 && d < 6500 && d > -6500 {
			over.x = max(4200, min(fieldWide-4200, (over.x+fieldWide/2)%fieldWide))
		}
	}
	r.footings = append(r.footings, each)
}

func (f *footing) at(tick int) int {
	if f.sway == 0 {
		return f.x
	}
	up := (f.phase + tick*f.speed) & 4095
	if up > 2047 {
		up = 4095 - up
	}
	eased := up * up * (3*2047 - 2*up) / (2047 * 2047)
	return f.x - f.sway + 2*f.sway*eased/2047
}

func (f *footing) hidden(tick int) bool {
	return f.gone > 0 && (f.kind != leaf || tick-f.gone < regrows)
}

func gapAt(y int) int { return between(7400, 14000, y, 0, 1700000) }
func wideAt(y int) int {
	if y < 1500000 {
		return between(6800, 4600, y, 60000, 1500000)
	}
	return between(4600, 2400, y, 1500000, 3500000)
}
func mistAt(y int) int { return between(0, 130, y, 100000, 3600000) }

func (r *run) hard(y int) int {
	switch r.level {
	case 0:
		return y * 14 / 10
	case full:
		return y + 300000
	}
	return y
}

var lessons = [][]int{{}, {leaves, big}, {kites, wind}, {storm, tiny}, {}}
var known = [][]int{{plain}, {leaves, big}, {leaves, big, kites, wind},
	{leaves, big, kites, wind, storm, tiny}, {leaves, big, kites, wind, storm, tiny}}

func (r *run) begin() {
	from, count := r.next, len(r.stretches)
	now := stretch{kind: resting, from: from}
	tall, each := 45000, bridgeOf(r.making)
	if r.level == full {
		tall = 25000
	}
	if count > 0 {
		before, taught := r.stretches[count-1], lessons[r.making]
		switch {
		case (from+60000)/each > (before.from+60000)/each:
			now.kind, tall = span, 90000
			if r.level == 0 {
				tall = 900000
			}
			r.bridges = append(r.bridges, from+6000)
			if r.making > 0 && r.making < full {
				r.making++
				r.lessons, r.bag = 0, nil
				r.parts = append(r.parts, part{r.making, from})
			}
		case before.kind != resting:
			tall = between(50000, 32000, from, 0, 1500000)
		default:
			if r.lessons < len(taught) {
				now.kind, now.lesson, tall = taught[r.lessons], true, 70000
				r.lessons++
			} else {
				if len(r.bag) == 0 {
					r.bag = append([]int{}, known[r.making]...)
				}
				pick := r.chance(len(r.bag))
				now.kind = r.bag[pick]
				r.bag = append(r.bag[:pick], r.bag[pick+1:]...)
				if now.kind == wind {
					tall = 60000 + r.chance(30000)
				} else {
					tall = 80000 + r.chance(50000)
				}
				if r.making >= full && from > 900000 && now.kind != wind && now.kind != big && r.chance(100) < between(25, 80, from, 900000, 2000000) {
					now.also = wind
					if from > 1500000 && (now.kind == leaves || now.kind == kites || now.kind == tiny) && r.chance(2) != 0 {
						now.also = storm
					}
				}
			}
			if now.kind == wind || now.also == wind {
				now.way = -1
				if r.chance(2) != 0 {
					now.way = 1
				}
			}
		}
	}
	now.to = from + tall
	r.stretches = append(r.stretches, now)
}

func (r *run) spot(near, reach, least int) int {
	const edge = 4200
	side := -1
	if r.chance(2) != 0 {
		side = 1
	}
	far := least + r.chance(reach)
	x := near + side*far
	if x < edge {
		return min(fieldWide-edge, near+far)
	}
	if x > fieldWide-edge {
		return max(edge, near-far)
	}
	return x
}

func (r *run) make() {
	for r.lastY < r.ground+ahead {
		y := r.lastY
		now := r.stretches[len(r.stretches)-1]
		if y >= now.to {
			r.next = now.to
			r.begin()
			now = r.stretches[len(r.stretches)-1]
		}
		gap, wide := gapAt(r.hard(y)), wideAt(r.hard(y))
		if r.level == 0 {
			wide += between(1000, 0, y, 0, 300000)
		}
		step := min(14500, gap*(80+r.chance(41))/100)
		x := r.spot(r.lastX, 12500, 3500)
		follow := func(x, y int) { r.lastX, r.lastY = x, y }
		switch now.kind {
		case resting:
			r.put(still, x, y+step*8/10, wide+800, 0, 0)
			follow(x, y+step*8/10)
			r.side(45)
		case span:
			r.put(still, x, y+8000, spans, 0, 0)
			follow(x, y+8000)
		case plain, wind:
			// High up the wind blows over leaves as well.
			on := still
			if y > 1500000 && r.chance(100) < 40 {
				on = leaf
			}
			r.put(on, x, y+step, wide, 0, 0)
			follow(x, y+step)
			r.side(40)
		case leaves:
			dry := false
			if now.lesson {
				dry = r.made%2 == 0
			} else {
				dry = r.chance(100) < between(45, 80, y, 0, 2000000)
			}
			if dry {
				r.put(leaf, x, y+step, wide+400, 0, 0)
			} else {
				r.put(still, x, y+step, wide, 0, 0)
			}
			follow(x, y+step)
			r.side(30)
			if now.also == storm {
				r.cloud(35)
			}
		case kites:
			// Two kites at most, then something that stays to rest on.
			flies := (now.lesson || r.chance(100) < between(60, 90, y, 0, 1500000)) && r.kites < 2
			sway := 5000 + r.chance(6000)
			if flies {
				r.kites++
				x = max(4200+sway, min(fieldWide-4200-sway, x))
				r.put(kite, x, y+step, wide+400, sway, between(14, 26, y, 100000, 2000000)+r.chance(6))
			} else {
				r.kites = 0
				r.put(still, x, y+step, wide, 0, 0)
			}
			follow(x, y+step)
			if now.also == storm {
				r.cloud(35)
			} else if !flies {
				r.side(60)
			}
		case big:
			at := y + step*9/10
			r.put(still, x, at, wide, 0, 0)
			beside := r.spot(x, 5500, 7000)
			r.put(drum, beside, at+2500+r.chance(2500), 5200, 0, 0)
			over := r.spot(beside, 7000, 3500)
			far := at + 23000 + r.chance(between(6000, 14000, y, 0, 1500000))
			r.put(still, over, far, wide+1000, 0, 0)
			r.put(still, r.spot(over, 9000, 3500), far-3500, wide, 0, 0)
			follow(over, far)
		case storm:
			r.put(still, x, y+step, wide, 0, 0)
			follow(x, y+step)
			often := between(35, 60, y, 0, 2000000)
			if now.lesson {
				often = 75
			}
			if !r.cloud(often) {
				r.side(60)
			}
		case tiny:
			at := y + step*8/10
			r.put(stone, x, at, 2600, 0, 0)
			follow(x, at)
			if r.chance(100) < 70 {
				beside := r.spot(x, 14000, 3500)
				r.put(stone, beside, at-1500+r.chance(3000), 2600, 0, 0)
			}
			if now.also == storm {
				r.cloud(30)
			}
		}
	}
}

func (r *run) cloud(often int) bool {
	if r.chance(100) >= often {
		return false
	}
	x := r.spot(r.lastX, 6500, 6800)
	r.put(cloud, x, r.lastY+5000+r.chance(3000), 4800, 0, 0)
	return true
}

func (r *run) side(often int) {
	if r.chance(100) >= often+between(35, -30, r.hard(r.lastY), 200000, 2500000) {
		return
	}
	x := r.spot(r.lastX, 9500, 8000)
	r.put(still, x, r.lastY-2500+r.chance(5000), wideAt(r.hard(r.lastY)), 0, 0)
}

func (r *run) stretchAt(y int) stretch {
	for _, each := range r.stretches {
		if y < each.to {
			return each
		}
	}
	return r.stretches[len(r.stretches)-1]
}

func (r *run) score() int { return r.peak / metre }

// learned says how far the run's person is with learning, after it.
func (r *run) learned() int {
	now := r.part()
	if now.level < full && r.peak-now.from >= learnedAt && (now.level > 0 || r.soars > 0) {
		return now.level + 1
	}
	return now.level
}

// part is the one of the way the bird is in: each of a learner's begins at a bridge.
func (r *run) part() part {
	for index := len(r.parts) - 1; index > 0; index-- {
		if r.peak >= r.parts[index].from {
			return r.parts[index]
		}
	}
	return r.parts[0]
}

func (r *run) step(axis int) {
	if r.ended {
		return
	}
	r.tick++
	wanted := axis * fastest / turnSteps
	if r.dizzy > 0 {
		wanted = 0
	}
	r.vx += max(-push, min(push, wanted-r.vx))
	// Just thrown back up, it is spared the wind that brought it down.
	if r.shelter > 0 {
		r.shelter--
	}
	blown := 0
	if now := r.stretchAt(r.y); r.soar == 0 && r.shelter == 0 && (now.kind == wind || now.also == wind) {
		blown = now.way * between(110, 180, r.y, 0, 2000000)
	}
	r.x = (r.x + r.vx + blown + fieldWide) % fieldWide
	from := r.y
	if r.soar > 0 {
		r.soar--
		r.vy = soarSpeed
		if r.soar == 0 {
			r.vy = hop
		}
	} else {
		r.vy -= gravity
	}
	r.y += r.vy
	if r.dizzy > 0 {
		r.dizzy--
	}

	var landed *footing
	if r.vy < 0 {
		var on *footing
		for index := range r.footings {
			each := &r.footings[index]
			if each.hidden(r.tick) || each.y > from || each.y < r.y || (on != nil && on.y >= each.y) {
				continue
			}
			if _, _, clings := reaches(each.wide); size(apart(r.x, each.at(r.tick))) <= clings {
				on = each
			}
		}
		// At the very top it still gets hold of a footing it all but reached.
		if on == nil && r.vy >= -gravity && from >= r.y {
			for index := range r.footings {
				each := &r.footings[index]
				if each.hidden(r.tick) || each.y <= from || each.y > from+grasp || (on != nil && on.y <= each.y) {
					continue
				}
				if _, toes, _ := reaches(each.wide); size(apart(r.x, each.at(r.tick))) <= toes {
					on = each
				}
			}
		}
		if on != nil {
			r.land(on, on.y > from)
			landed = on
		}
	} else if r.soar == 0 && r.dizzy == 0 {
		for index := range r.footings {
			each := &r.footings[index]
			if each.kind != cloud || each.gone > 0 {
				continue
			}
			if size(apart(r.x, each.x)) < each.wide/2+700 && r.y+3000 > each.y-1500 && r.y < each.y-1000 {
				r.vy, r.dizzy, r.links = -100, 16, 0
				each.gone = r.tick
				break
			}
		}
	}
	if r.y > r.peak {
		if len(r.bridges) > 0 && r.y >= r.bridges[0] {
			r.bridges, r.mother = r.bridges[1:], true
		}
		r.peak = r.y
	}
	mist := 0
	if r.soar == 0 && r.level > 0 {
		mist = mistAt(r.peak)
	}
	if mist > 0 || r.y-eye > r.ground {
		r.ground = max(r.ground+mist, r.y-eye)
		if r.footings[0].y < r.ground-8000 {
			left := r.footings[:0]
			for _, each := range r.footings {
				if each.y >= r.ground-8000 {
					left = append(left, each)
				}
			}
			r.footings = left
		}
		r.make()
	}
	if r.y < r.ground-drop {
		free := r.part().level < full && r.peak-r.part().from < learnedAt
		if free || r.mother {
			if !free {
				r.mother = false
			}
			r.vy, r.dizzy, r.links, r.shelter = caughtHop, 0, 0, 110
		} else {
			r.ended = true
		}
	}
	if r.level == 0 && landed != nil && landed.wide == spans {
		r.ended = true
	}
	if r.tick >= mostTicks {
		r.ended = true
	}
}

func (r *run) land(on *footing, grasped bool) {
	far := size(apart(r.x, on.at(r.tick)))
	centre, toes, _ := reaches(on.wide)
	r.y = on.y
	r.landings++
	r.dizzy = 0
	springs := on.kind == cloud || on.kind == drum
	ready := r.level > 0 || r.landings > sureHops
	tip := !springs && !grasped && ready && far > centre && far <= toes
	cling := !springs && (grasped || far > toes)
	if on.kind == leaf || on.kind == cloud {
		on.gone = r.tick
	}
	switch {
	case on.kind == drum:
		r.vy = drumHop
	case on.kind == cloud:
		r.vy = stompHop
	case tip:
		r.tips++
		r.vy = tipLow + (tipTop-tipLow)*(far-centre)/(toes-centre)
		// One footing gives one feather: hopping on the spot earns nothing more.
		anew := !on.tipped
		on.tipped = true
		if !anew {
			r.vy = hop
		} else if r.links++; r.links == linksOne {
			r.links, r.soar, r.vy = 0, soaring, soarSpeed
			r.soars++
		}
	default:
		r.vy = hop
		// Only the middle costs the feathers: one that aims for the edge and slips keeps them.
		if cling {
			r.clings++
		} else if r.level > 0 {
			r.links = 0
		}
	}
}

// replay plays a run again by its steering, as ui/rules.js writes it: how many
// ticks since the last change, and a letter from A for -16 to g for 16. It is
// refused where no hand could have made it so.
func replay(seed uint32, level int, turns string) (*run, bool) {
	r, axis, passed, digits := newRun(seed, level), 0, 0, 0
	for index := range len(turns) {
		letter := turns[index]
		if letter >= '0' && letter <= '9' {
			passed = passed*10 + int(letter-'0')
			if digits++; digits > 6 {
				return nil, false
			}
			continue
		}
		to := 0
		switch {
		case letter >= 'A' && letter <= 'Z':
			to = int(letter-'A') - turnSteps
		case letter >= 'a' && letter <= 'g':
			to = int(letter-'a') + 26 - turnSteps
		default:
			return nil, false
		}
		if digits == 0 || to == axis || (passed == 0 && r.tick > 0) {
			return nil, false
		}
		for ; passed > 0; passed-- {
			r.step(axis)
		}
		if r.ended {
			return nil, false
		}
		axis, digits = to, 0
	}
	if digits > 0 {
		return nil, false
	}
	for !r.ended {
		r.step(axis)
	}
	return r, true
}
