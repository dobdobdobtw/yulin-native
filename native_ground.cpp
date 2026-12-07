#include "native_ground.hpp"

#include <algorithm>
#include <cmath>
#include <vector>

namespace yulin {
namespace {
float wrap01(float value) {
    value = std::fmod(value, 1.0f);
    return value < 0.0f ? value + 1.0f : value;
}

float terrainHeight(float x, float y) {
    return 0.08f * std::sin(x * 0.47f) * std::cos(y * 0.39f)
         + 0.035f * std::sin((x + y) * 1.7f);
}
}

NativeGround::~NativeGround() { shutdown(); }

bool NativeGround::load(SDL_Renderer* renderer, const char* path) {
    shutdown();
    if (!renderer || !path) return false;
    SDL_Surface* surface = SDL_LoadBMP(path);
    if (!surface) return false;
    texture_ = SDL_CreateTextureFromSurface(renderer, surface);
    textureWidth_ = surface->w;
    textureHeight_ = surface->h;
    SDL_FreeSurface(surface);
    if (!texture_) {
        textureWidth_ = textureHeight_ = 0;
        return false;
    }
    SDL_SetTextureBlendMode(texture_, SDL_BLENDMODE_NONE);
    SDL_SetTextureScaleMode(texture_, SDL_ScaleModeLinear);
    return true;
}

void NativeGround::shutdown() {
    if (texture_) SDL_DestroyTexture(texture_);
    texture_ = nullptr;
    textureWidth_ = textureHeight_ = 0;
}

void NativeGround::render(SDL_Renderer* renderer, int width, int height, int horizon,
                          float worldX, float worldY, float yaw, float fov) const {
    if (!renderer || !texture_ || width <= 0 || height <= 0) return;
    const float forwardX = std::sin(yaw);
    const float forwardY = -std::cos(yaw);
    const float rightX = std::cos(yaw);
    const float rightY = std::sin(yaw);
    const float projection = static_cast<float>(height) * 0.46f;
    const float cameraHeight = 1.75f;
    constexpr int rows = 30;
    constexpr int columns = 34;
    constexpr float nearDepth = 0.65f;
    constexpr float farDepth = 52.0f;
    constexpr float maxSlope = 0.76f;

    std::vector<SDL_Vertex> vertices;
    std::vector<int> indices;
    vertices.reserve(rows * columns * 4);
    indices.reserve(rows * columns * 6);

    // 以相機前方的世界空間深度建立地形格網；每格是真正的 3D 四邊形。
    for (int row = rows - 1; row >= 0; --row) {
        const float t0 = static_cast<float>(row) / rows;
        const float t1 = static_cast<float>(row + 1) / rows;
        const float depth0 = nearDepth * std::pow(farDepth / nearDepth, t0);
        const float depth1 = nearDepth * std::pow(farDepth / nearDepth, t1);
        for (int column = 0; column < columns; ++column) {
            const float side0 = (static_cast<float>(column) / columns - 0.5f) * 2.0f;
            const float side1 = (static_cast<float>(column + 1) / columns - 0.5f) * 2.0f;
            const float lateral0 = side0 * depth0 * maxSlope;
            const float lateral1 = side1 * depth1 * maxSlope;
            const float wx[4] = {
                worldX + forwardX * depth0 + rightX * lateral0,
                worldX + forwardX * depth0 + rightX * lateral1,
                worldX + forwardX * depth1 + rightX * lateral1,
                worldX + forwardX * depth1 + rightX * lateral0};
            const float wy[4] = {
                worldY + forwardY * depth0 + rightY * lateral0,
                worldY + forwardY * depth0 + rightY * lateral1,
                worldY + forwardY * depth1 + rightY * lateral1,
                worldY + forwardY * depth1 + rightY * lateral0};
            const float depth[4] = {depth0, depth0, depth1, depth1};
            const float lateral[4] = {lateral0, lateral1, lateral1, lateral0};
            const int base = static_cast<int>(vertices.size());
            for (int i = 0; i < 4; ++i) {
                const float h = terrainHeight(wx[i], wy[i]);
                const float screenX = width * 0.5f + lateral[i] / depth[i] / std::tan(fov * 0.5f) * width * 0.5f;
                const float screenY = horizon + projection * (cameraHeight - h) / depth[i];
                SDL_Vertex vertex{};
                vertex.position = {screenX, screenY};
                vertex.color = {255, 255, 255, 255};
                vertex.tex_coord = {wrap01(wx[i] * 0.115f + wy[i] * 0.073f), wrap01(wx[i] * 0.037f + wy[i] * 0.051f)};
                vertices.push_back(vertex);
            }
            indices.insert(indices.end(), {base, base + 1, base + 2, base, base + 2, base + 3});
        }
    }
    SDL_RenderGeometry(renderer, texture_, vertices.data(), static_cast<int>(vertices.size()),
                       indices.data(), static_cast<int>(indices.size()));
}

} // namespace yulin
