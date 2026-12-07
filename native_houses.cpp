#include "native_houses.hpp"

#include <algorithm>
#include <array>
#include <cmath>

namespace yulin {
namespace {

struct Point3 { float x; float z; float y; };

struct Projected {
    SDL_FPoint position{};
    float depth{};
};

bool project(const Point3& point, int width, int height, int horizon,
             float cameraX, float cameraZ, float yaw, float pitch, float fov, Projected& out) {
    (void)horizon;
    const float forwardX = std::sin(yaw);
    const float forwardZ = -std::cos(yaw);
    const float rightX = std::cos(yaw);
    const float rightZ = std::sin(yaw);
    const float dx = point.x - cameraX;
    const float dz = point.z - cameraZ;
    const float depth = dx * forwardX + dz * forwardZ;
    const float pitchCos = std::cos(pitch);
    const float pitchSin = std::sin(pitch);
    const float viewDepth = depth * pitchCos + (1.75f - point.y) * pitchSin;
    constexpr float cameraNearClip = 0.12f;
    if (depth <= 0.18f || viewDepth <= cameraNearClip) return false;
    const float lateral = dx * rightX + dz * rightZ;
    const float projection = static_cast<float>(height) * 0.44f;
    const float viewVertical = depth * pitchSin - (1.75f - point.y) * pitchCos;
    out.depth = viewDepth;
    out.position.x = width * 0.5f + lateral / viewDepth / std::tan(fov * 0.5f) * width * 0.5f;
    out.position.y = height * 0.5f - projection * viewVertical / viewDepth;
    return true;
}

void drawQuad(SDL_Renderer* renderer, const std::array<Point3, 4>& points,
              SDL_Color color, int width, int height, int horizon,
              float cameraX, float cameraZ, float yaw, float pitch, float fov) {
    SDL_Vertex vertices[4]{};
    for (int i = 0; i < 4; ++i) {
        Projected projected;
        if (!project(points[i], width, height, horizon, cameraX, cameraZ, yaw, pitch, fov, projected)) return;
        vertices[i].position = projected.position;
        vertices[i].color = color;
        vertices[i].tex_coord = {0.0f, 0.0f};
    }
    const int indices[] = {0, 1, 2, 0, 2, 3};
    SDL_RenderGeometry(renderer, nullptr, vertices, 4, indices, 6);
}

SDL_Color shade(SDL_Color color, float factor) {
    color.r = static_cast<Uint8>(std::clamp(color.r * factor, 0.0f, 255.0f));
    color.g = static_cast<Uint8>(std::clamp(color.g * factor, 0.0f, 255.0f));
    color.b = static_cast<Uint8>(std::clamp(color.b * factor, 0.0f, 255.0f));
    return color;
}

} // namespace

NativeHouses::NativeHouses()
    : houses_{
          {34.0f, 14.0f, 5.8f, 4.8f, 2.8f, 1.35f},
          {43.0f, 19.0f, 5.8f, 4.8f, 2.8f, 1.35f},
          {53.0f, 13.0f, 6.2f, 5.0f, 2.9f, 1.40f},
          {62.0f, 22.0f, 5.8f, 4.8f, 2.8f, 1.35f},
          {73.0f, 15.0f, 6.2f, 5.0f, 2.9f, 1.40f},
          {82.0f, 28.0f, 5.8f, 4.8f, 2.8f, 1.35f}}
{}

void NativeHouses::render(SDL_Renderer* renderer, int width, int height, int horizon,
                          float cameraX, float cameraZ, float yaw, float pitch, float fov) const {
    if (!renderer) return;
    const SDL_Color wall{177, 126, 82, 255};
    const SDL_Color plaster{203, 161, 111, 255};
    const SDL_Color roof{104, 48, 34, 255};
    const SDL_Color roofLight{135, 66, 43, 255};
    const SDL_Color wood{82, 45, 28, 255};
    const SDL_Color window{48, 92, 103, 255};

    for (const auto& house : houses_) {
        const float x0 = house.centerX - house.width * 0.5f;
        const float x1 = house.centerX + house.width * 0.5f;
        const float z0 = house.centerZ - house.depth * 0.5f;
        const float z1 = house.centerZ + house.depth * 0.5f;
        const float y0 = 0.0f;
        const float y1 = house.wallHeight;
        const float ridgeZ = house.centerZ;
        const float roofY = house.wallHeight + house.roofHeight;

        // 立體外牆：四面分開著色，讓房屋不再是平面色塊。
        drawQuad(renderer, {{{x0, z0, y0}, {x1, z0, y0}, {x1, z0, y1}, {x0, z0, y1}}}, plaster,
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
        drawQuad(renderer, {{{x1, z1, y0}, {x0, z1, y0}, {x0, z1, y1}, {x1, z1, y1}}}, shade(wall, 0.82f),
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
        drawQuad(renderer, {{{x0, z1, y0}, {x0, z0, y0}, {x0, z0, y1}, {x0, z1, y1}}}, shade(wall, 0.90f),
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
        drawQuad(renderer, {{{x1, z0, y0}, {x1, z1, y0}, {x1, z1, y1}, {x1, z0, y1}}}, shade(wall, 0.72f),
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);

        // 前牆門與兩扇窗，使用略微外移的面避免與牆面閃爍。
        const float front = z0 - 0.012f;
        const float doorW = 1.05f;
        drawQuad(renderer, {{{house.centerX - doorW * 0.5f, front, 0.0f},
                             {house.centerX + doorW * 0.5f, front, 0.0f},
                             {house.centerX + doorW * 0.5f, front, 2.05f},
                             {house.centerX - doorW * 0.5f, front, 2.05f}}}, wood,
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
        for (float windowX : {x0 + 1.05f, x1 - 1.05f}) {
            drawQuad(renderer, {{{windowX - 0.48f, front - 0.014f, 1.05f},
                                 {windowX + 0.48f, front - 0.014f, 1.05f},
                                 {windowX + 0.48f, front - 0.014f, 1.95f},
                                 {windowX - 0.48f, front - 0.014f, 1.95f}}}, window,
                     width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
        }

        // 雙坡瓦頂：屋脊與牆體共用同一個 footprint，投影後可看見立體屋簷。
        drawQuad(renderer, {{{x0 - 0.18f, z0 - 0.18f, y1}, {x1 + 0.18f, z0 - 0.18f, y1},
                             {x1 + 0.18f, ridgeZ, roofY}, {x0 - 0.18f, ridgeZ, roofY}}}, roofLight,
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
        drawQuad(renderer, {{{x1 + 0.18f, z1 + 0.18f, y1}, {x0 - 0.18f, z1 + 0.18f, y1},
                             {x0 - 0.18f, ridgeZ, roofY}, {x1 + 0.18f, ridgeZ, roofY}}}, roof,
                 width, height, horizon, cameraX, cameraZ, yaw, pitch, fov);
    }
}

void NativeHouses::resolvePlayerCollision(float& worldX, float& worldZ, float radius) const {
    const float safeRadius = std::max(0.05f, radius);
    for (const auto& house : houses_) {
        // 屋頂四周各外伸 0.18，碰撞外框同步包含這段外伸，
        // 因此玩家不會穿過看得見的屋簷或牆體。
        constexpr float roofOverhang = 0.18f;
        const float minX = house.centerX - house.width * 0.5f - roofOverhang - safeRadius;
        const float maxX = house.centerX + house.width * 0.5f + roofOverhang + safeRadius;
        const float minZ = house.centerZ - house.depth * 0.5f - roofOverhang - safeRadius;
        const float maxZ = house.centerZ + house.depth * 0.5f + roofOverhang + safeRadius;
        if (worldX < minX || worldX > maxX || worldZ < minZ || worldZ > maxZ) continue;

        // 同一 footprint 的最小穿透軸推出；外牆邊界與渲染外框完全一致。
        const float pushLeft = worldX - minX;
        const float pushRight = maxX - worldX;
        const float pushFront = worldZ - minZ;
        const float pushBack = maxZ - worldZ;
        const float smallest = std::min({pushLeft, pushRight, pushFront, pushBack});
        if (smallest == pushLeft) worldX = minX;
        else if (smallest == pushRight) worldX = maxX;
        else if (smallest == pushFront) worldZ = minZ;
        else worldZ = maxZ;
    }
}

} // namespace yulin
