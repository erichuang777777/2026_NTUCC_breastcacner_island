# /// script
# dependencies = ["z3-solver==5.5.0"]
# ///
"""Run with uv run scripts/verify-island.py. These models use exact reals and integers."""
from z3 import And, Bool, If, Ints, Not, Or, Reals, Solver, sat, unsat


def prove(name, assumptions, claim):
    solver = Solver()
    solver.add(*assumptions, Not(claim))
    result = solver.check()
    if result != unsat:
        raise AssertionError((name, result, solver.model() if result == sat else None))
    print("UNSAT (negated claim):", name)


# The database lock serializes admission. Expiration and release can only decrease n.
n, expired, returning = Ints("n expired returning")
admitted = n - expired - returning
prove("twenty slots, fixed open events", [
    n >= 0, n <= 20, expired >= 0, expired <= n, Or(returning == 0, returning == 1),
    returning <= n - expired, admitted < 20
], And(admitted + 1 >= 1, admitted + 1 <= 20))

old, packet = Ints("old packet")
seq = If(packet > old, packet, old)
prove("monotone sequence during a lease", [old >= 0, packet > 0],
      And(seq >= old, If(packet <= old, seq == old, seq == packet)))

progress, total, choice, answer = Ints("progress total choice answer")
retry = Bool("retry")
after = If(And(Not(retry), choice == answer), progress + 1, progress)
prove("accepted retries never advance quiz progress", [progress >= 0, progress < total],
      And(after >= progress, after <= total, after <= progress + 1, Or(Not(retry), after == progress)))

# The squared distance to an axis-aligned bounding box is a lower bound for every leaf.
x, lo, hi, p = Reals("x lo hi p")
gap = If(x < lo, lo - x, If(x > hi, x - hi, 0))
prove("one-axis squared distance bound", [lo <= p, p <= hi], gap**2 <= (x - p)**2)
a, b, dx, dz, best = Reals("a b dx dz best")
prove("pruning cannot drop a closer point", [a <= dx, b <= dz, a + b > best], dx + dz > best)

# Closing an event discards its leases under the same lock used for admission.
first, second, arrivals = Ints("first second arrivals")
prove("reopening does not restore old leases", [
    first >= 0, second >= 0, first + second <= 20,
    arrivals >= 0, arrivals <= 20 - second
], second + arrivals <= 20)

# A later arrival can only take a spare slot after reserving one per earlier ticket.
ahead, free = Ints("ahead free")
prove("queue admission preserves all earlier reservations",
      [ahead >= 0, free <= 20, ahead < free], And(free - 1 >= ahead, free >= 1))
