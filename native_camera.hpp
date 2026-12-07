#pragma once

namespace yulin {

class NativeCamera {
public:
    static constexpr float FirstPersonViewDistance = 165.0f;
    static constexpr float MinViewDistance = 50.0f;
    static constexpr float MaxViewDistance = 300.0f;

    void reset(float yaw = 0.0f);
    void rotate(float dx, float dy);
    void setDistance(float distance);
    float yaw() const { return yaw_; }
    float pitch() const { return pitch_; }
    float distance() const { return distance_; }

private:
    float yaw_{0.0f};
    float pitch_{-0.04f};
    float distance_{FirstPersonViewDistance};
};

} // namespace yulin
