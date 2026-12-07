#include "native_crowd.hpp"

#include <algorithm>
#include <cmath>
#include <string>
#include <utility>

namespace yulin {
namespace { int distance(CityCell a, CityCell b) { return std::abs(a.x - b.x) + std::abs(a.z - b.z); } }

NativeCrowd::NativeCrowd() { reset(); }

void NativeCrowd::reset() {
    npcs_.clear();
    static constexpr const char* names[] = {"玄武", "青雲", "沈相", "蘇掌櫃", "林阿福", "韓太醫", "趙小乙", "黑風", "雲娘", "李牧"};
    static constexpr const char* titles[] = {"禁軍校尉", "巡尉", "百姓", "商人", "官員", "工匠", "農戶", "遊俠"};
    npcs_.reserve(300);
    for (int i = 0; i < 300; ++i) {
        const NpcKind kind = i < 35 ? NpcKind::Guard : i < 60 ? NpcKind::Official : i < 285 ? NpcKind::Commoner : NpcKind::Rebel;
        CityCell position{2 + (i * 17) % (NativeCity::Width - 4),
                          2 + (i * 29) % (NativeCity::Height - 4)};
        if (i < 24) {
            position = {15 + (i % 6) - 3, 7 + (i / 6) - 2};
            if (position.x == 15 && position.z == 7) position.x = 16;
        }
        NativeNpc npc;
        npc.name = std::string(names[i % 10]) + std::to_string(i + 1);
        npc.title = titles[i % 8];
        npc.kind = kind;
        npc.position = position;
        npc.home = position;
        npc.goal = position;
        npc.worldX = static_cast<float>(position.x);
        npc.worldZ = static_cast<float>(position.z);
        npc.hp = 100;
        npc.mood = 35 + (i * 13) % 61;
        npc.alive = true;
        npc.brainSeed = 0x9E3779B9u ^ static_cast<std::uint32_t>(i * 2654435761u);
        npc.thinkClock = static_cast<float>(i % 17) * 0.07f;
        npc.energy = 0.55f + static_cast<float>(i % 40) / 100.0f;
        npcs_.push_back(std::move(npc));
    }
}

void NativeCrowd::tick(float dt, CityCell emperorCell, const NativeCity& city) {
    (void)city;
    for (auto& npc : npcs_) {
        if (!npc.alive) continue;
        const float previousX = npc.worldX;
        const float previousZ = npc.worldZ;
        npc.thinkClock -= dt;
        npc.energy = std::min(1.0f, npc.energy + dt * 0.018f);
        if (npc.thinkClock <= 0.0f) {
            // 每名 NPC 以自己的 seed、需求與距離皇帝狀態作一次獨立 utility 決策。
            npc.brainSeed = npc.brainSeed * 1664525u + 1013904223u;
            const float impulse = static_cast<float>((npc.brainSeed >> 8) % 1000) / 1000.0f;
            const bool seekEmperor = distance(npc.position, emperorCell) < 6 && npc.kind != NpcKind::Rebel;
            const bool returnHome = npc.energy < 0.18f || (npc.kind == NpcKind::Official && npc.mood < 45);
            if (seekEmperor && impulse > 0.28f) npc.goal = emperorCell;
            else if (returnHome || impulse < 0.42f) npc.goal = npc.home;
            else npc.goal = {2 + static_cast<int>((npc.brainSeed >> 16) % (NativeCity::Width - 4)),
                             2 + static_cast<int>(npc.brainSeed % (NativeCity::Height - 4))};
            npc.energy = std::max(0.0f, npc.energy - 0.006f);
            npc.mood = std::clamp(npc.mood + (seekEmperor ? 1 : -1), 0, 100);
            npc.thinkClock = 0.35f + impulse * 1.4f;
        }

        const float dx = static_cast<float>(npc.goal.x) - npc.worldX;
        const float dz = static_cast<float>(npc.goal.z) - npc.worldZ;
        const float distanceToGoal = std::sqrt(dx * dx + dz * dz);
        npc.walking = distanceToGoal > 0.05f;
        if (npc.walking) {
            // 原本速度對第一人稱視角像快轉，改為較自然的步行速度。
            const float speed = npc.kind == NpcKind::Guard ? 0.42f : 0.30f;
            const float step = std::min(distanceToGoal, speed * std::max(0.0f, dt));
            npc.worldX += dx / distanceToGoal * step;
            npc.worldZ += dz / distanceToGoal * step;
            npc.animationTime += std::max(0.0f, dt) * (npc.kind == NpcKind::Guard ? 2.1f : 1.8f);
        } else {
            npc.animationTime += std::max(0.0f, dt) * 0.9f;
        }
        // 朝向以本幀真正發生的位移為準，而不是以 AI 仍在思考中的 goal 為準。
        // 這可排除換目標、到達目標邊界與碰撞修正時「身體朝一邊、腳往另一邊」的情況。
        const float actualMoveX = npc.worldX - previousX;
        const float actualMoveZ = npc.worldZ - previousZ;
        if (actualMoveX * actualMoveX + actualMoveZ * actualMoveZ > 0.000001f) {
            npc.facingYaw = std::atan2(actualMoveX, -actualMoveZ);
        }
        npc.position.x = std::clamp(static_cast<int>(std::lround(npc.worldX)), 1, NativeCity::Width - 2);
        npc.position.z = std::clamp(static_cast<int>(std::lround(npc.worldZ)), 1, NativeCity::Height - 2);
    }
}

void NativeCrowd::pushAsideByPlayer(float playerX, float playerZ, float moveX, float moveZ, float radius) {
    const float safeRadius = std::max(0.25f, radius);
    const float moveLength = std::sqrt(moveX * moveX + moveZ * moveZ);
    float directionX = moveLength > 0.0001f ? moveX / moveLength : 1.0f;
    float directionZ = moveLength > 0.0001f ? moveZ / moveLength : 0.0f;
    for (auto& npc : npcs_) {
        if (!npc.alive) continue;
        const float dx = playerX - npc.worldX;
        const float dz = playerZ - npc.worldZ;
        const float distanceSquared = dx * dx + dz * dz;
        if (distanceSquared >= safeRadius * safeRadius) continue;

        const float distanceValue = std::sqrt(distanceSquared);
        const float previousX = npc.worldX;
        const float previousZ = npc.worldZ;
        if (distanceValue > 0.0001f) {
            directionX = moveLength > 0.0001f ? directionX : dx / distanceValue;
            directionZ = moveLength > 0.0001f ? directionZ : dz / distanceValue;
        }
        const float push = safeRadius - distanceValue + 0.025f;
        npc.worldX = std::clamp(npc.worldX + directionX * push, 1.2f,
                                static_cast<float>(NativeCity::Width - 2) - 0.2f);
        npc.worldZ = std::clamp(npc.worldZ + directionZ * push, 1.2f,
                                static_cast<float>(NativeCity::Height - 2) - 0.2f);
        const float actualPushX = npc.worldX - previousX;
        const float actualPushZ = npc.worldZ - previousZ;
        if (actualPushX * actualPushX + actualPushZ * actualPushZ > 0.000001f) {
            npc.facingYaw = std::atan2(actualPushX, -actualPushZ);
        }
        npc.position.x = std::clamp(static_cast<int>(std::lround(npc.worldX)), 1, NativeCity::Width - 2);
        npc.position.z = std::clamp(static_cast<int>(std::lround(npc.worldZ)), 1, NativeCity::Height - 2);
    }
}

NativeNpc* NativeCrowd::nearest(CityCell cell, int maxDistance) {
    NativeNpc* best = nullptr;
    int bestDistance = maxDistance + 1;
    for (auto& npc : npcs_) if (npc.alive && distance(cell, npc.position) < bestDistance) { best = &npc; bestDistance = distance(cell, npc.position); }
    return best;
}

NativeNpc* NativeCrowd::spawn(NpcKind kind, std::string name, std::string title, CityCell position) {
    NativeNpc npc;
    npc.name = std::move(name); npc.title = std::move(title); npc.kind = kind;
    npc.position = position; npc.home = position; npc.goal = position;
    npc.worldX = static_cast<float>(position.x);
    npc.worldZ = static_cast<float>(position.z);
    npc.brainSeed = rng_++;
    npcs_.push_back(std::move(npc));
    return &npcs_.back();
}

bool NativeCrowd::orderNearest(CityCell emperorCell, std::string& result) {
    NativeNpc* npc = nearest(emperorCell, 8);
    if (!npc) { result = "附近沒有能接旨的臣民。"; return false; }
    npc->mood = std::min(100, npc->mood + 5);
    npc->position = npc->home;
    npc->worldX = static_cast<float>(npc->home.x);
    npc->worldZ = static_cast<float>(npc->home.z);
    result = npc->name + "領旨，返回職守處理政務。";
    return true;
}

bool NativeCrowd::raid(std::string& result) {
    auto rebel = std::find_if(npcs_.begin(), npcs_.end(), [](const NativeNpc& n) { return n.alive && n.kind == NpcKind::Rebel; });
    auto guard = std::find_if(npcs_.begin(), npcs_.end(), [](const NativeNpc& n) { return n.alive && n.kind == NpcKind::Guard; });
    if (rebel == npcs_.end()) { result = "城內已無流寇，京城安定。"; return false; }
    if (guard == npcs_.end()) { result = "沒有可調動的禁軍。"; return false; }
    rebel->hp -= 45; guard->hp -= 12;
    if (rebel->hp <= 0) { rebel->alive = false; result = "禁軍擒獲流寇頭目，京城安定提升！"; }
    else result = "交鋒激烈，流寇仍在負隅頑抗。";
    return true;
}

int NativeCrowd::livingGuards() const { return static_cast<int>(std::count_if(npcs_.begin(), npcs_.end(), [](const NativeNpc& n) { return n.alive && n.kind == NpcKind::Guard; })); }
int NativeCrowd::livingHostiles() const { return static_cast<int>(std::count_if(npcs_.begin(), npcs_.end(), [](const NativeNpc& n) { return n.alive && n.kind == NpcKind::Rebel; })); }

} // namespace yulin
