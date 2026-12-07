#include "native_gameplay.hpp"

#include <algorithm>
#include <cmath>
#include <sstream>

namespace yulin {
namespace {

constexpr std::size_t index(BuildingId id) { return static_cast<std::size_t>(id); }

const std::array<Building, index(BuildingId::Count)> kBuildings{{
    {BuildingId::Hall, "太和殿", 0, 5, 420, 2, 0, 0, 3},
    {BuildingId::Gate, "城門", 0, 5, 260, 1, 0, 3, 0},
    {BuildingId::Market, "東市", 0, 5, 220, 0, 90, 0, 1},
    {BuildingId::Homes, "民坊", 0, 5, 240, 3, 35, 0, 0},
    {BuildingId::Barracks, "禁軍營", 0, 5, 360, 0, 0, 8, 0},
    {BuildingId::Academy, "翰林院", 0, 5, 320, 0, 0, 0, 8},
    {BuildingId::Granary, "常平倉", 0, 5, 280, 4, 40, 0, 0},
    {BuildingId::Wall, "京城城牆", 0, 5, 500, 1, 0, 5, 0},
}};

const std::array<Policy, 4> kPolicies{{
    {"relief", "開倉賑濟", -180, 12, 0, 0, 2, -1},
    {"training", "整軍備戰", -120, -2, 14, 0, 0, 0},
    {"academy", "興學育才", -100, 0, 0, 12, 3, 0},
    {"tax-cut", "減免田賦", -80, 10, 0, 4, 1, -3},
}};

const std::array<Event, 3> kEvents{{
    {"flood", "黃河春汛", "水患逼近州府，朝廷必須即刻決斷。", {{{"撥銀修堤", "堤防穩固，百姓感念聖恩。", -260, 9, 0, 0, 2}, {"命地方自理", "地方官怨聲載道，水患擴大。", -40, -10, 0, 0, -3}}}},
    {"border", "北境烽煙", "邊關急報，遊牧騎兵正在試探防線。", {{{"增援邊軍", "邊關守住，軍心大振。", -200, 0, 13, 0, 1}, {"遣使議和", "暫時止戈，但朝野議論紛紛。", -90, 3, -3, 4, -2}}}},
    {"scholar", "翰林請命", "士林請求開設新學，培養治國人才。", {{{"准其所請", "文脈昌盛，天下士子歸心。", -140, 2, 0, 13, 5}, {"暫緩此議", "守成無過，但錯失改革良機。", 40, -3, 0, -5, -1}}}},
}};

} // namespace

ImperialSimulation::ImperialSimulation() { reset(); }

void ImperialSimulation::reset(std::uint32_t seed) {
    rng_ = seed;
    economyTimer_ = 0.0f;
    eventTimer_ = 0.0f;
    state_ = {};
    state_.population = 148;
    state_.gold = 2400;
    state_.morale = 82;
    state_.army = 68;
    state_.culture = 74;
    state_.court = 80;
    state_.tax = 12;
    state_.palaceHp = 1500;
    state_.season = Season::Spring;
    state_.pendingEvent = -1;
    for (std::size_t i = 0; i < kBuildings.size(); ++i) state_.buildings[i] = kBuildings[i];
    state_.buildings[index(BuildingId::Hall)].level = 2;
    state_.buildings[index(BuildingId::Gate)].level = 2;
    state_.buildings[index(BuildingId::Homes)].level = 2;
    state_.buildings[index(BuildingId::Barracks)].level = 2;
    addLog("新朝局建立：陛下親臨皇城，百官恭候聖裁。");
}

void ImperialSimulation::addLog(const std::string& text) {
    state_.log.push_back(text);
    if (state_.log.size() > 24) state_.log.erase(state_.log.begin());
}

void ImperialSimulation::clampStats() {
    state_.gold = std::max(0, state_.gold);
    state_.population = std::max(0, state_.population);
    state_.morale = std::clamp(state_.morale, 0, 100);
    state_.army = std::clamp(state_.army, 0, 100);
    state_.culture = std::clamp(state_.culture, 0, 100);
    state_.court = std::clamp(state_.court, 0, 100);
    state_.tax = std::clamp(state_.tax, 0, 30);
    state_.palaceHp = std::clamp(state_.palaceHp, 0, 1500);
    if (state_.palaceHp == 0) state_.ending = Ending::PalaceFallen;
}

void ImperialSimulation::tick(float seconds) {
    if (state_.ending != Ending::None) return;
    economyTimer_ += seconds;
    eventTimer_ += seconds;
    if (economyTimer_ >= 30.0f) {
        economyTimer_ = std::fmod(economyTimer_, 30.0f);
        const auto& homes = state_.buildings[index(BuildingId::Homes)];
        state_.population += std::max(0, homes.level - 1);
        state_.morale += homes.level > 0 ? 1 : -1;
        clampStats();
    }
    if (eventTimer_ >= 75.0f && state_.pendingEvent < 0) {
        eventTimer_ = 0.0f;
        maybeCreateEvent();
    }
}

int ImperialSimulation::buildingCost(const Building& building) const {
    return building.baseCost * (building.level + 1);
}

bool ImperialSimulation::build(BuildingId id, std::string& result) {
    auto& b = state_.buildings[index(id)];
    if (b.level >= b.maxLevel) { result = std::string(b.name) + "已達最高等級。"; return false; }
    const int cost = buildingCost(b);
    if (state_.gold < cost) { result = "國庫不足，無法興建「" + std::string(b.name) + "」。"; return false; }
    state_.gold -= cost;
    ++b.level;
    state_.morale += b.moralePerLevel;
    state_.army += b.armyPerLevel;
    state_.culture += b.culturePerLevel;
    addLog("「" + std::string(b.name) + "」提升至第" + std::to_string(b.level) + "級。");
    clampStats();
    result = "奉旨營建：" + std::string(b.name) + "。";
    return true;
}

bool ImperialSimulation::applyPolicy(const std::string& id, std::string& result) {
    const auto it = std::find_if(kPolicies.begin(), kPolicies.end(), [&](const Policy& p) { return id == p.id; });
    if (it == kPolicies.end()) { result = "未知政令。"; return false; }
    if (state_.gold + it->goldDelta < 0) { result = "國庫不足，這道政令暫不可行。"; return false; }
    state_.gold += it->goldDelta;
    state_.morale += it->moraleDelta;
    state_.army += it->armyDelta;
    state_.culture += it->cultureDelta;
    state_.court += it->courtDelta;
    state_.tax += it->taxDelta;
    addLog("頒布「" + std::string(it->name) + "」。");
    clampStats();
    result = std::string(it->name) + "已頒行天下。";
    return true;
}

void ImperialSimulation::maybeCreateEvent() {
    const auto eventIndex = static_cast<int>((rng_ = rng_ * 1664525u + 1013904223u) % kEvents.size());
    state_.pendingEvent = eventIndex;
    addLog("急報：" + std::string(kEvents[eventIndex].title) + "，請陛下裁決。");
}

const Event* ImperialSimulation::currentEvent() const {
    if (state_.pendingEvent < 0 || state_.pendingEvent >= static_cast<int>(kEvents.size())) return nullptr;
    return &kEvents[static_cast<std::size_t>(state_.pendingEvent)];
}

bool ImperialSimulation::chooseEvent(std::size_t option, std::string& result) {
    const Event* event = currentEvent();
    if (!event || option >= event->options.size()) { result = "目前沒有待批事件。"; return false; }
    const auto& choice = event->options[option];
    state_.gold += choice.goldDelta;
    state_.morale += choice.moraleDelta;
    state_.army += choice.armyDelta;
    state_.culture += choice.cultureDelta;
    state_.court += choice.courtDelta;
    addLog(std::string(event->title) + "：" + choice.outcome);
    state_.pendingEvent = -1;
    clampStats();
    result = choice.outcome;
    return true;
}

bool ImperialSimulation::advanceSeason(std::string& result) {
    if (state_.ending != Ending::None) { result = "朝局已定，無法再推進。"; return false; }
    if (state_.pendingEvent >= 0) { result = "尚有急報待批，請先處理事件。"; return false; }
    int income = state_.population * state_.tax / 10;
    for (const auto& b : state_.buildings) income += b.level * b.goldPerLevel;
    state_.gold += income;
    state_.gold -= std::max(0, state_.population / 10 - state_.buildings[index(BuildingId::Granary)].level * 2);
    state_.morale += state_.tax > 20 ? -5 : 2;
    state_.turn++;
    state_.day += 90;
    state_.season = static_cast<Season>((static_cast<int>(state_.season) + 1) % 4);
    clampStats();
    if (state_.turn >= 12) {
        if (state_.morale >= 78 && state_.culture >= 75) state_.ending = Ending::Golden;
        else if (state_.army < 20 || state_.morale < 20) state_.ending = Ending::Rebellion;
        else state_.ending = Ending::Steady;
    }
    addLog("入" + std::string(seasonName(state_.season)) + "，歲入結算：" + std::to_string(income) + "兩。");
    result = state_.ending == Ending::None ? "新季開始，請陛下巡視皇城。" : endingName(state_.ending);
    return true;
}

const char* ImperialSimulation::seasonName(Season season) {
    switch (season) { case Season::Spring: return "春"; case Season::Summer: return "夏"; case Season::Autumn: return "秋"; case Season::Winter: return "冬"; }
    return "春";
}

const char* ImperialSimulation::endingName(Ending ending) {
    switch (ending) { case Ending::Golden: return "盛世已成，史稱金色朝局。"; case Ending::Restore: return "百廢俱興，中興之主名留青史。"; case Ending::Steady: return "守成有功，天下安定。"; case Ending::Rebellion: return "民心離散，朝局陷入危局。"; case Ending::PalaceFallen: return "皇城陷落，帝國終結。"; default: return "朝局未定。"; }
}

std::string ImperialSimulation::summary() const {
    std::ostringstream out;
    out << "第" << state_.turn << "季 " << seasonName(state_.season) << " | 國庫 " << state_.gold << "兩 | 民心 " << state_.morale << " | 軍勢 " << state_.army << " | 文治 " << state_.culture;
    if (const auto* event = currentEvent()) out << " | 急報：" << event->title;
    return out.str();
}

} // namespace yulin
