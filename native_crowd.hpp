#pragma once

#include "native_city.hpp"

#include <cstdint>
#include <string>
#include <vector>

namespace yulin {

enum class NpcKind { Official, Commoner, Guard, Rebel, Nomad };
struct NativeNpc {
    std::string name;
    std::string title;
    NpcKind kind{NpcKind::Commoner};
    CityCell position{};
    CityCell home{};
    int hp{100};
    int mood{60};
    bool alive{true};
};

class NativeCrowd {
public:
    NativeCrowd();
    void reset();
    void tick(float dt, CityCell emperorCell, const NativeCity& city);
    NativeNpc* nearest(CityCell cell, int maxDistance = 4);
    NativeNpc* spawn(NpcKind kind, std::string name, std::string title, CityCell position);
    bool orderNearest(CityCell emperorCell, std::string& result);
    bool raid(std::string& result);
    const std::vector<NativeNpc>& all() const { return npcs_; }
    int livingGuards() const;
    int livingHostiles() const;

private:
    std::vector<NativeNpc> npcs_;
    std::uint32_t rng_{1337};
    float thinkTimer_{0.0f};
};

} // namespace yulin
