#pragma once

#include <array>
#include <cstdint>
#include <string>
#include <vector>

namespace yulin {

enum class BuildingId : std::uint8_t { Hall, Gate, Market, Homes, Barracks, Academy, Granary, Wall, Count };
enum class Season : std::uint8_t { Spring, Summer, Autumn, Winter };

enum class Ending : std::uint8_t { None, Golden, Restore, Steady, Rebellion, PalaceFallen };

struct Building {
    BuildingId id;
    const char* name;
    int level{0};
    int maxLevel{5};
    int baseCost{180};
    int moralePerLevel{0};
    int goldPerLevel{0};
    int armyPerLevel{0};
    int culturePerLevel{0};
};

struct Policy {
    const char* id;
    const char* name;
    int goldDelta{0};
    int moraleDelta{0};
    int armyDelta{0};
    int cultureDelta{0};
    int courtDelta{0};
    int taxDelta{0};
};

struct EventOption {
    const char* text;
    const char* outcome;
    int goldDelta{0};
    int moraleDelta{0};
    int armyDelta{0};
    int cultureDelta{0};
    int courtDelta{0};
};

struct Event {
    const char* id;
    const char* title;
    const char* description;
    std::array<EventOption, 2> options;
};

struct GameState {
    int turn{0};
    int day{1};
    int population{148};
    int gold{2400};
    int morale{82};
    int army{68};
    int culture{74};
    int court{80};
    int tax{12};
    int palaceHp{1500};
    Ending ending{Ending::None};
    Season season{Season::Spring};
    std::array<Building, static_cast<std::size_t>(BuildingId::Count)> buildings{};
    std::vector<std::string> log;
    int pendingEvent{-1};
};

class ImperialSimulation {
public:
    ImperialSimulation();

    void reset(std::uint32_t seed = 20261203);
    void tick(float seconds);
    bool build(BuildingId id, std::string& result);
    bool applyPolicy(const std::string& id, std::string& result);
    bool chooseEvent(std::size_t option, std::string& result);
    bool advanceSeason(std::string& result);

    const GameState& state() const { return state_; }
    GameState& state() { return state_; }
    const Event* currentEvent() const;
    std::string summary() const;
    static const char* seasonName(Season season);
    static const char* endingName(Ending ending);

private:
    GameState state_;
    std::uint32_t rng_{20261203};
    float economyTimer_{0.0f};
    float eventTimer_{0.0f};

    void addLog(const std::string& text);
    void clampStats();
    void maybeCreateEvent();
    int buildingCost(const Building& building) const;
};

} // namespace yulin
