/** M 地圖俯視基準範圍；由相機中心位置負責取景偏移，保持原圖等比例。 */
export const STRATEGIC_MAP_BASE_LEFT_EXTENT = 160
export const STRATEGIC_MAP_BASE_RIGHT_EXTENT = 160
export const STRATEGIC_MAP_BASE_VERTICAL_EXTENT = 160
// 以黃框為裁切邊界，整張原圖以同一倍率放大；所有場景物件會同步縮放。
export const STRATEGIC_MAP_ZOOM = 1
/** 上帝視角相機向世界左側（西側）微移。 */
export const STRATEGIC_MAP_CAMERA_X = -4
/** 綠色玩家箭頭的視覺校正位移：向左、向下少量偏移。 */
export const PLAYER_MAP_MARKER_X_OFFSET = -20
export const PLAYER_MAP_MARKER_Z_OFFSET = -16
