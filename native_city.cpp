#include "native_city.hpp"

namespace yulin {

NativeCity::NativeCity()
    : landmarks_{{{15, 3}, {5, 3}, {23, 3}, {15, 10}, {2, 7}, {28, 7}, {8, 11}, {22, 11}}} {}

bool NativeCity::isInside(CityCell cell) const {
    return cell.x > 0 && cell.x < Width - 1 && cell.z > 0 && cell.z < Height - 1;
}

bool NativeCity::isBlocked(CityCell cell) const {
    if (!isInside(cell)) return true;
    return (cell.x >= 12 && cell.x <= 18 && cell.z >= 2 && cell.z <= 5) ||
           (cell.x >= 3 && cell.x <= 8 && cell.z >= 2 && cell.z <= 5) ||
           (cell.x >= 21 && cell.x <= 26 && cell.z >= 2 && cell.z <= 5) ||
           (cell.x >= 12 && cell.x <= 17 && cell.z >= 9 && cell.z <= 12);
}

CityZone NativeCity::zoneAt(CityCell cell) const {
    if (!isInside(cell)) return CityZone::Wall;
    if (cell.z <= 5 && cell.x >= 12 && cell.x <= 18) return CityZone::Palace;
    if (cell.z <= 5) return CityZone::InnerCity;
    if (cell.x <= 3 || cell.x >= Width - 4 || cell.z >= Height - 3) return CityZone::OuterTown;
    if (cell.x == 1 || cell.x == Width - 2 || cell.z == 1 || cell.z == Height - 2) return CityZone::Wall;
    return CityZone::Gate;
}

std::string_view NativeCity::zoneName(CityZone zone) const {
    switch (zone) {
        case CityZone::Palace: return "皇城宮殿";
        case CityZone::InnerCity: return "內城";
        case CityZone::OuterTown: return "外城民坊";
        case CityZone::Gate: return "城門通道";
        case CityZone::Wall: return "城牆";
        case CityZone::Plain: return "城外平原";
    }
    return "未知區域";
}

} // namespace yulin
