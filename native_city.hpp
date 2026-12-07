#pragma once

#include <array>
#include <string_view>

namespace yulin {

struct CityCell { int x{}; int z{}; };

enum class CityZone { Palace, InnerCity, OuterTown, Gate, Wall, Plain };

class NativeCity {
public:
    // 中央保留皇城建築區，外圍是可自由行走的開放大地。
    static constexpr int Width = 100;
    static constexpr int Height = 60;

    NativeCity();
    bool isInside(CityCell cell) const;
    bool isBlocked(CityCell cell) const;
    CityZone zoneAt(CityCell cell) const;
    std::string_view zoneName(CityZone zone) const;
    const std::array<CityCell, 8>& landmarks() const { return landmarks_; }

private:
    std::array<CityCell, 8> landmarks_{};
};

} // namespace yulin
