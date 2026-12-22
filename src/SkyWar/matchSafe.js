/** Màn trận: lấp kín cửa sổ, chỉ cắt tối đa ~1 thân máy bay ở mép (24px ngang, 30px dọc), rồi giãn thêm tối đa 10%.
    Cửa sổ lệch tỉ lệ hơn nữa (vd. 21:9) thì phần dư hiện nền bản đồ mờ. Dùng cho phòng, phòng tập và ải viễn chinh */
export const MATCH_SAFE = { w: 1280 - 48, h: 720 - 60, stretch: 1.1 };
