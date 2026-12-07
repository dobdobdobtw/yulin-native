#include "native_crowd.hpp"

#include <algorithm>
#include <cmath>
#include <utility>

namespace yulin {
namespace { int distance(CityCell a, CityCell b) { return std::abs(a.x - b.x) + std::abs(a.z - b.z); } }

NativeCrowd::NativeCrowd() { reset(); }

void NativeCrowd::reset() {
    npcs_.clear();
    npcs_.push_back({"玄武", "禁軍校尉", NpcKind::Guard, {6, 4}, {6, 4}, 100, 72, true});
    npcs_.push_back({"青雲", "禁軍巡尉", NpcKind::Guard, {24, 10}, {24, 10}, 100, 65, true});
    npcs_.push_back({"沈相", "首輔大臣", NpcKind::Official, {15, 4}, {15, 4}, 100, 55, true});
    npcs_.push_back({"蘇掌櫃", "東市商人", NpcKind::Commoner, {24, 4}, {24, 4}, 100, 67, true});
    npcs_.push_back({"林阿福", "城中百姓", NpcKind::Commoner, {7, 10}, {7, 10}, 100, 50, true});
    npcs_.push_back({"韓太醫", "太醫令", NpcKind::Official, {19, 10}, {19, 10}, 100, 78, true});
    npcs_.push_back({"趙小乙", "城門守卒", NpcKind::Guard, {2, 7}, {2, 7}, 100, 58, true});
    npcs_.push_back({"黑風", "流寇頭目", NpcKind::Rebel, {28, 7}, {28, 7}, 100, 30, true});
}

void NativeCrowd::tick(float dt, CityCell emperorCell, const NativeCity& city) {
    (void)emperorCell;
    thinkTimer_ -= dt;
    if (thinkTimer_ > 0.0f) return;
    thinkTimer_ = 0.8f;
    for (auto& npc : npcs_) {
        if (!npc.alive || npc.kind == NpcKind::Rebel || distance(npc.position, npc.home) <= 0) continue;
        CityCell next = npc.position;
        if (next.x < npc.home.x) ++next.x; else if (next.x > npc.home.x) --next.x;
        if (next.z < npc.home.z) ++next.z; else if (next.z > npc.home.z) --next.z;
        if (!city.isBlocked(next)) npc.position = next;
    }
}

NativeNpc* NativeCrowd::nearest(CityCell cell, int maxDistance) {
    NativeNpc* best = nullptr;
    int bestDistance = maxDistance + 1;
    for (auto& npc : npcs_) if (npc.alive && distance(cell, npc.position) < bestDistance) { best = &npc; bestDistance = distance(cell, npc.position); }
    return best;
}

NativeNpc* NativeCrowd::spawn(NpcKind kind, std::string name, std::string title, CityCell position) {
    npcs_.push_back({std::move(name), std::move(title), kind, position, position, 100, 60, true});
    return &npcs_.back();
}

bool NativeCrowd::orderNearest(CityCell emperorCell, std::string& result) {
    NativeNpc* npc = nearest(emperorCell, 8);
    if (!npc) { result = "附近沒有能接旨的臣民。"; return false; }
    npc->mood = std::min(100, npc->mood + 5);
    npc->position = npc->home;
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
