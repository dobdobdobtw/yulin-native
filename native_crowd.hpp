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
    std::uint32_t brainSeed{0};
    float thinkClock{0.0f};
    float energy{1.0f};
    CityCell goal{};
    float worldX{0.0f};
    float worldZ{0.0f};
    float animationTime{0.0f};
    float facingYaw{0.0f};
    bool walking{false};
};

class NativeCrowd {
public:
    NativeCrowd();
    void reset();
    void tick(float dt, CityCell emperorCell, const NativeCity& city);
    void pushAsideByPlayer(float playerX, float playerZ, float moveX, float moveZ,
                           float radius = 0.52f);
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
};

} // namespace yulin
