import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeDiemTB } from "./utils.js";

describe("GradesTab - Xử lý nhập điểm số thập phân (5.7, 6,7)", () => {
  const SCORE_INPUT_REGEX = /^(?:10(?:\.0{0,2})?|[0-9](?:\.[0-9]{0,2})?)$/;

  describe("1. Regex kiểm tra tính hợp lệ của điểm số", () => {
    it("chấp nhận số nguyên từ 0 đến 10", () => {
      for (let i = 0; i <= 10; i++) {
        assert.equal(SCORE_INPUT_REGEX.test(String(i)), true, `Số ${i} phải hợp lệ`);
      }
    });

    it("chấp nhận số thập phân hợp lệ với 1 hoặc 2 chữ số sau dấu chấm", () => {
      const validDecimals = ["0.5", "5.7", "6.7", "6.75", "8.25", "9.9", "10.0", "10.00"];
      for (const val of validDecimals) {
        assert.equal(SCORE_INPUT_REGEX.test(val), true, `Điểm ${val} phải hợp lệ`);
      }
    });

    it("chấp nhận trạng thái đang gõ dở dang kết thúc bằng dấu chấm", () => {
      const inProgress = ["0.", "5.", "7.", "9."];
      for (const val of inProgress) {
        assert.equal(SCORE_INPUT_REGEX.test(val), true, `Chuỗi dở dang ${val} phải hợp lệ`);
      }
    });

    it("từ chối các giá trị không hợp lệ (ngoài khoảng 0-10, ký tự lạ, quá 2 số thập phân)", () => {
      const invalidValues = ["-1", "10.1", "10.5", "11", "5..", "5.755", "abc", "e", "5-7"];
      for (const val of invalidValues) {
        assert.equal(SCORE_INPUT_REGEX.test(val), false, `Chuỗi ${val} phải bị từ chối`);
      }
    });
  });

  describe("2. Logic chuẩn hóa khi người dùng gõ / dán điểm (handleScoreChange)", () => {
    function processInput(raw) {
      let str = String(raw ?? "").trim().replace(/,/g, ".");
      if (str === ".") str = "0.";
      if (str === "") return { valid: true, value: null };
      if (!SCORE_INPUT_REGEX.test(str)) {
        return { valid: false, value: str };
      }
      return { valid: true, value: str };
    }

    it("tự động chuyển đổi dấu phẩy ',' thành dấu chấm '.'", () => {
      assert.deepEqual(processInput("5,7"), { valid: true, value: "5.7" });
      assert.deepEqual(processInput("6,7"), { valid: true, value: "6.7" });
      assert.deepEqual(processInput("8,25"), { valid: true, value: "8.25" });
      assert.deepEqual(processInput("5,"), { valid: true, value: "5." });
    });

    it("tự động thêm '0.' khi người dùng gõ dấu chấm hoặc dấu phẩy đầu tiên", () => {
      assert.deepEqual(processInput("."), { valid: true, value: "0." });
      assert.deepEqual(processInput(","), { valid: true, value: "0." });
    });

    it("xóa điểm khi xóa trống ô", () => {
      assert.deepEqual(processInput(""), { valid: true, value: null });
      assert.deepEqual(processInput(null), { valid: true, value: null });
      assert.deepEqual(processInput("   "), { valid: true, value: null });
    });

    it("từ chối khi người dùng gõ dấu phẩy kèm giá trị không hợp lệ", () => {
      assert.deepEqual(processInput("11,5"), { valid: false, value: "11.5" });
      assert.deepEqual(processInput("-2,5"), { valid: false, value: "-2.5" });
      assert.deepEqual(processInput("a,b"), { valid: false, value: "a.b" });
    });
  });

  describe("3. Logic dọn dẹp khi blur khỏi ô input (handleScoreBlur)", () => {
    function processBlur(currentVal) {
      if (typeof currentVal === "string") {
        let cleaned = currentVal.trim();
        if (cleaned.endsWith(".")) {
          cleaned = cleaned.slice(0, -1);
        }
        return cleaned === "" ? null : Number(cleaned);
      }
      return currentVal;
    }

    it("cắt bỏ dấu chấm thừa nếu người dùng dừng ở '5.' hoặc '0.'", () => {
      assert.equal(processBlur("5."), 5);
      assert.equal(processBlur("0."), 0);
      assert.equal(processBlur("10."), 10);
    });

    it("chuẩn hóa chuỗi số thập phân sang number khi blur", () => {
      assert.equal(processBlur("5.7"), 5.7);
      assert.equal(processBlur("6.75"), 6.75);
    });
  });

  describe("4. Tự động tính toán Điểm trung bình (computeDiemTB) theo thời gian thực", () => {
    it("tính chính xác ĐTB khi nhập chuỗi số thập phân lẫn số nguyên", () => {
      const grades = {
        diem_mieng: "5.7",
        diem_vo: 6,
        diem_15_phut: "6.7",
        diem_1_tiet: "7.5",
        diem_thi: 8,
      };
      // Trọng số: (5.7*1 + 6*1 + 6.7*1 + 7.5*2 + 8*3) / 8
      // = (5.7 + 6 + 6.7 + 15 + 24) / 8 = 57.4 / 8 = 7.175 -> làm tròn 7.2
      const tb = computeDiemTB(grades);
      assert.equal(tb, 7.2);
    });
  });

  describe("5. Chuẩn hóa payload số trước khi gửi lưu database", () => {
    function cleanRowForSave(row, scoreKeys) {
      const cleanScores = {};
      scoreKeys.forEach((key) => {
        const v = row[key];
        if (v === null || v === undefined || v === "") {
          cleanScores[key] = null;
        } else {
          let cleanStr = String(v).replace(/,/g, ".");
          if (cleanStr.endsWith(".")) cleanStr = cleanStr.slice(0, -1);
          const num = Number(cleanStr);
          cleanScores[key] = isNaN(num) ? null : num;
        }
      });
      return {
        ...cleanScores,
        diem_tb: computeDiemTB(cleanScores),
      };
    }

    it("chuẩn hóa tất cả chuỗi '5.7', '6,7', '8.' thành số chuẩn trước khi lưu", () => {
      const rawInput = {
        diem_mieng: "5.7",
        diem_vo: "6,7",
        diem_15_phut: "8.",
        diem_1_tiet: 7.5,
        diem_thi: "",
      };
      const cleaned = cleanRowForSave(rawInput, ["diem_mieng", "diem_vo", "diem_15_phut", "diem_1_tiet", "diem_thi"]);
      assert.equal(typeof cleaned.diem_mieng, "number");
      assert.equal(cleaned.diem_mieng, 5.7);
      assert.equal(typeof cleaned.diem_vo, "number");
      assert.equal(cleaned.diem_vo, 6.7);
      assert.equal(typeof cleaned.diem_15_phut, "number");
      assert.equal(cleaned.diem_15_phut, 8);
      assert.equal(cleaned.diem_1_tiet, 7.5);
      assert.equal(cleaned.diem_thi, null);
    });
  });
});
