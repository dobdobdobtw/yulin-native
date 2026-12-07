#pragma once

#include "native_gameplay.hpp"

namespace yulin {

// The first faithful native rules port currently lives in native_gameplay.
// This named facade keeps the C++ module boundary aligned with rules.ts/data.ts/types.ts.
using NativeRules = ImperialSimulation;

} // namespace yulin
