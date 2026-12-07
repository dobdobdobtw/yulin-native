#include "native_camera.hpp"

#include <algorithm>

namespace yulin {

void NativeCamera::reset(float yaw) { yaw_ = yaw; pitch_ = -0.04f; }
void NativeCamera::rotate(float dx, float dy) { yaw_ -= dx * 0.0032f; pitch_ = std::clamp(pitch_ - dy * 0.0028f, -1.12f, 0.78f); }
void NativeCamera::setDistance(float distance) { distance_ = std::clamp(distance, MinViewDistance, MaxViewDistance); }

} // namespace yulin
