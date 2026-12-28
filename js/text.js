// 「漢字《かんじ》」と書くと ふりがなになる
export const rb = s => s.replace(/([\u4e00-\u9fff々]+)《(.+?)》/g, '<ruby>$1<rt>$2</rt></ruby>');
export const plain = s => s.replace(/《.+?》/g, '').replace(/ /g, '');
