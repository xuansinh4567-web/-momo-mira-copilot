import Image from "next/image";
import Link from "next/link";
import "./pitch.css";
import { PitchMotion } from "./PitchMotion";

/** Class của trang pitch đều có tiền tố `pp-` (xem pitch.css) để không đụng style của ví. */
const s = new Proxy({} as Record<string, string>, { get: (_t, k) => `pp-${String(k)}` });

const APP_HREF = "/app";

const MARQUEE_ITEMS = [
  "10 GIÂY QUYẾT ĐỊNH",
  "CHỐNG LỪA ĐẢO",
  "3 TRỤ CỘT",
  "KHÓA 15 GIÂY",
  "MIRA AI",
  "MOMO TECH CONTEST 2026",
];

const NAV = [
  { href: "#van-de", label: "Vấn đề" },
  { href: "#san-pham", label: "Sản phẩm" },
  { href: "#co-che", label: "Cơ chế" },
  { href: "#kiem-thu", label: "Kiểm thử" },
  { href: "#lo-trinh", label: "Lộ trình" },
];

const SCENARIOS: Array<{ name: string; story: string; result: string; tone: Tone }> = [
  {
    name: "Giả Công an (Không dấu)",
    story: "“Can bo Bo Cong An xac minh” bảo chuyển vào tài khoản tạm giữ",
    result: "Chỉ ra đây là tài khoản cá nhân mới hoạt động. Bấm Xác nhận chuyển sẽ bị khóa 15 giây",
    tone: "crit",
  },
  {
    name: "Giả Shipper GHTK",
    story: "Tổng đài giả đòi phí hủy gói hội viên",
    result: "Cảnh báo: tên tổng đài nhưng là tài khoản cá nhân",
    tone: "warn",
  },
  {
    name: "Hack Zalo lệch CoP",
    story: "“Anh Thành mượn gấp” nhưng chủ tài khoản là người khác",
    result: "Cảnh báo tên người nhận không khớp",
    tone: "warn",
  },
  {
    name: "Ví Mule nhiệm vụ",
    story: "Nạp tiền “làm nhiệm vụ nhận hoa hồng”",
    result: "Chỉ ra ví gom tiền từ nhiều ví rồi rút ngay, khóa 15 giây",
    tone: "crit",
  },
  {
    name: "Blacklist SIMO",
    story: "Tài khoản nằm trong danh sách đen",
    result: "Chặn hẳn, số dư giữ nguyên",
    tone: "block",
  },
  {
    name: "Tên thật “Hải Quân” (Sạch)",
    story: "Trả tiền cho freelancer tên PHAM HAI QUAN",
    result: "Cho qua, không báo nhầm dù tên chứa chữ “hải quan”",
    tone: "safe",
  },
];

type Tone = "safe" | "note" | "warn" | "crit" | "block";

const TIERS: Array<{ range: string; name: string; desc: string; tone: Tone; grow: number }> = [
  { range: "0–34", name: "Cho qua", desc: "Không làm phiền", tone: "safe", grow: 35 },
  { range: "35–64", name: "Lưu ý", desc: "1 dòng nhắc kiểm tra tên", tone: "note", grow: 30 },
  { range: "65–79", name: "Cảnh báo", desc: "Bằng chứng + nút báo cáo", tone: "warn", grow: 15 },
  { range: "80–99", name: "Khóa 15 giây", desc: "Đọc hồ sơ người nhận trước khi mở", tone: "crit", grow: 20 },
  { range: "100", name: "Chặn", desc: "Danh sách đen", tone: "block", grow: 8 },
];

const TEAM_MEMBERS = [
  {
    name: "Mai Xuân Sinh",
    role: "Sản phẩm & Risk Engine",
    photo: "/pitch/team/member-1.png",
  },
  {
    name: "Nguyễn Duy Hoàng",
    role: "Trải nghiệm cảnh báo & tích hợp",
    photo: "/pitch/team/member-2.png",
  },
  {
    name: "Trần Bùi Đạt Thành",
    role: "AI chatbot & bảo mật AI",
    photo: "/pitch/team/member-3.png",
  },
] as const;

function Phone({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  return (
    <div className={s.phone}>
      <Image
        src={src}
        alt={alt}
        width={860}
        height={1864}
        unoptimized
        priority={priority}
        className={s.phoneImg}
      />
    </div>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className={s.kicker} data-reveal="">
      {children}
    </p>
  );
}

function TryButton({ big, children = "Dùng thử MIRA" }: { big?: boolean; children?: React.ReactNode }) {
  return (
    <Link href={APP_HREF} className={big ? `${s.cta} ${s.ctaBig}` : s.cta} data-magnet="">
      {children}
      <span aria-hidden>→</span>
    </Link>
  );
}

export function PitchPage() {
  return (
    <div className={`${s.root} pp-anim`}>
      {/* 0 · Thanh điều hướng */}
      <header className={s.nav}>
        <div className={s.navInner}>
          <a href="#top" className={s.brand}>
            <Image src="/pitch/momo-logo.svg" alt="" width={30} height={30} unoptimized />
            <span>
              <b>MoMo MIRA</b>
              <span className={s.brandTeam}> · VeryHuman</span>
            </span>
          </a>
          <nav aria-label="Các phần của trang" className={s.navLinks}>
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </nav>
          <div className={s.navActions}>
            <a
              href="/admin?f1=1"
              target="_blank"
              rel="noopener noreferrer"
              className={s.navAdmin}
              title="Mở trang Quản trị Rủi ro (/admin) ở tab mới — tự động đăng nhập"
            >
              Quản trị Admin <span aria-hidden>↗</span>
            </a>
            <Link href={APP_HREF} className={s.navCta} data-magnet="">
              Dùng thử
            </Link>
          </div>
        </div>
      </header>

      <PitchMotion />
      <noscript>
        <style>{".pp-anim [data-reveal],.pp-anim [data-stagger]>*{opacity:1!important;transform:none!important}"}</style>
      </noscript>

      <main id="top">
        {/* 1 · Mở đầu */}
        <section id="mo-dau" className={`${s.section} ${s.dark} ${s.hero}`} aria-labelledby="hero-h" data-star-canvas="">
          <div className={s.gridBg} aria-hidden />
          <div className={`${s.wrap} ${s.heroGrid}`}>
            <div data-stagger="">
              <Kicker>Hồ sơ MIRA · MoMo Tech Contest 2026</Kicker>
              <h1 id="hero-h" className={s.heroH}>
                <span className={s.heroHi}>10 giây</span> trước khi tiền rời ví.
              </h1>
              <p className={s.heroQuote}>
                Không chặn người dùng. Đặt bằng chứng trước mặt họ, ngay trước nút Xác nhận.
              </p>
              <p className={s.heroSub}>
                MIRA là trợ lý chống lừa đảo nằm trên màn hình chuyển tiền của Ví MoMo. Trước khi tiền đi, MIRA cho bạn
                biết người nhận thật sự là ai và vì sao giao dịch đáng ngờ.
              </p>
              <div className={s.heroActions}>
                <TryButton />
                <a href="#van-de" className={s.ghost}>
                  Đọc giới thiệu
                </a>
              </div>
              <p className={s.heroMeta}>Trợ lý AI · Chống lừa đảo · An ninh mạng · Không cần đăng nhập</p>
            </div>
            <figure className={s.heroFig} data-reveal="side" data-tilt="">
              <span className={s.tag}>Bằng chứng: tên cơ quan, tài khoản cá nhân</span>
              <Phone
                src="/pitch/confirm-police.jpg"
                alt="Màn Xác nhận chuyển tiền: MIRA báo đây là tài khoản cá nhân, không phải cơ quan hay tổ chức"
                priority
              />
            </figure>
          </div>
        </section>

        {/* Dải chữ chạy MoMo TechDay */}
        <div className={s.marquee} aria-hidden="true">
          <div className={s.marqueeTrack}>
            {[0, 1].map((dup) => (
              <div key={dup} className={s.marqueeTrack}>
                {MARQUEE_ITEMS.map((text, idx) => (
                  <span key={`${dup}-${text}`} className={`${s.marqueeItem} ${idx % 2 === 1 ? "is-solid" : ""}`}>
                    <span>{text}</span>
                    <i className={s.marqueeStar} />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 2 · Vấn đề */}
        <section id="van-de" className={s.section} aria-labelledby="problem-h">
          <div className={s.wrap}>
            <div className={s.split}>
              <div>
                <Kicker>Vấn đề</Kicker>
                <h2 id="problem-h" className={s.h2} data-reveal="">
                  Lừa đảo xảy ra ở nút Xác nhận.
                </h2>
                <p className={s.lede} data-reveal="">
                  Nạn nhân tự tay chuyển tiền. Lúc bấm nút, thứ họ thấy chỉ là cái tên chính kẻ gian bảo họ gõ vào, chứ
                  không phải người thật sự nhận tiền.
                </p>
              </div>
              <aside className={s.card} data-reveal="flip" data-spot="" data-tilt="">
                <p className={s.cardWho}>Bộ Công an · 29/12/2025</p>
                <p className={s.cardNum} data-count="40000">
                  40.000
                </p>
                <p className={s.cardUnit}>tỷ đồng thiệt hại (gần mức này)</p>
                <p className={s.cardDesc}>
                  <span data-count="24295">24.295</span> vụ lừa đảo chiếm đoạt tài sản trên không gian mạng, giai đoạn
                  2020–2025.
                </p>
                <p className={s.cite}>
                  Đại tá Nguyễn Thanh Hà, Phó Cục trưởng Cục Cảnh sát hình sự, tại hội thảo khoa học cấp quốc gia. Nguồn:
                  Cổng TTĐT Chính phủ, baochinhphu.vn.
                </p>
              </aside>
            </div>

            <h3 className={s.h3} data-reveal="">Thứ nạn nhân thấy trước khi bấm</h3>
            <dl className={s.slip} data-stagger="">
              <div>
                <dt>Tên người dùng gõ</dt>
                <dd>
                  <mark>Can bo Bo Cong An xac minh</mark>
                </dd>
              </div>
              <div>
                <dt>Ngân hàng</dt>
                <dd>MB Bank</dd>
              </div>
              <div>
                <dt>Số tài khoản</dt>
                <dd>889900112233</dd>
              </div>
              <div>
                <dt>Số tiền</dt>
                <dd>2.500.000đ</dd>
              </div>
              <div>
                <dt>Lời nhắn</dt>
                <dd>
                  <mark>Chuyen tien tam giu xac minh ho so dieu tra</mark>
                </dd>
              </div>
            </dl>
            <p className={s.src}>Kịch bản “Giả Công an (Không dấu)” có sẵn trong bản demo MIRA, dữ liệu giả lập.</p>
          </div>
        </section>

        {/* 3 · Vì sao cảnh báo hiện nay hụt */}
        <section id="vi-sao" className={`${s.section} ${s.alt}`} aria-labelledby="insight-h">
          <div className={s.wrap}>
            <Kicker>Vì sao cảnh báo hiện nay hụt</Kicker>
            <h2 id="insight-h" className={s.h2} data-reveal="">
              Soi người gửi: vừa làm phiền người thật, vừa lọt kẻ gian.
            </h2>
            <div className={s.twoCol} data-stagger="">
              <div className={s.list}>
                <h3>
                  Báo nhầm <em>người dùng thật</em>
                </h3>
                <p>Chuyển tiền lúc 2 giờ sáng</p>
                <p>Chuyển gần hết số dư để đóng viện phí, mua laptop</p>
                <p>Rút tiền về tài khoản ngân hàng chính chủ</p>
                <p>Trả tiền lần đầu cho người bán đồ cũ</p>
              </div>
              <div className={s.list}>
                <h3>
                  Bỏ lọt <em>kẻ gian</em>
                </h3>
                <p>Tài khoản mới mở, chưa ai báo cáo</p>
                <p>
                  Gõ không dấu: <code>Can bo Bo Cong An</code>
                </p>
                <p>
                  Chèn ký tự: <code>C.o.n.g A.n</code>, <code>V1en K1em S@t</code>
                </p>
                <p>
                  Tên miền Punycode <code>xn--</code>, Zalo người quen bị chiếm
                </p>
              </div>
            </div>
            <div className={s.flip} data-reveal="">
              <strong>
                MIRA đảo hướng: <span>chấm tài khoản người nhận</span>.
              </strong>
              <span className={s.src}>Lập luận thiết kế của nhóm. Ví dụ lấy từ bộ kịch bản kiểm thử.</span>
            </div>
          </div>
        </section>

        {/* 4 · MIRA kiểm tra gì */}
        <section id="kiem-tra" className={`${s.section} ${s.dark}`} aria-labelledby="checks-h">
          <div className={s.wrap}>
            <Kicker>MIRA làm gì</Kicker>
            <div className={s.split}>
              <div>
                <h2 id="checks-h" className={s.h2} data-reveal="">
                  MIRA kiểm tra gì trước khi bạn bấm Xác nhận.
                </h2>
                <div className={s.map} data-stagger="" role="table" aria-label="MIRA kiểm tra và người dùng thấy">
                  <div className={`${s.mapRow} ${s.mapHead}`} role="row">
                    <span role="columnheader">MIRA kiểm tra</span>
                    <span aria-hidden />
                    <span role="columnheader">Người dùng thấy</span>
                  </div>
                  {[
                    ["Tên thật của chủ tài khoản", "Chủ TK chính thức: PHAM VAN QUYET"],
                    ["Cá nhân hay tổ chức", "Tài khoản cá nhân, không phải tổ chức"],
                    ["Tài khoản mới hay cũ, tiền đổ về 60 phút", "Tài khoản mới, vừa nhận 62 triệu trong 60 phút"],
                    ["Danh sách SIMO, báo cáo cộng đồng", "Danh sách SIMO: sạch · Báo cáo lừa đảo: chưa có"],
                    ["Lời nhắn và đường link", "Lời nhắn giống kịch bản lừa đảo"],
                    ["Danh bạ điện thoại (khi chuyển tới số điện thoại)", "Số điện thoại lạ, chưa có trong Danh bạ"],
                  ].map(([a, b]) => (
                    <div key={a} className={s.mapRow} role="row">
                      <span role="cell" className={s.mapA}>
                        {a}
                      </span>
                      <span aria-hidden className={s.mapArr}>
                        →
                      </span>
                      <span role="cell" className={s.mapB}>
                        {b}
                      </span>
                    </div>
                  ))}
                </div>
                <p className={s.src}>5 dòng đầu lấy từ ca “Giả Công an”. Dòng cuối áp dụng khi chuyển tới số điện thoại.</p>
              </div>
              <div className={s.stack}>
                <aside className={s.card} data-reveal="flip" data-spot="" data-tilt="">
                  <p className={s.cardWho}>NHNN · Hệ thống SIMO · 10/2026</p>
                  <p className={s.cardNum} data-count="1.9" data-decimals="1" data-suffix=" triệu">
                    1,9 triệu
                  </p>
                  <p className={s.cardUnit}>lượt khách dừng hoặc hủy giao dịch sau khi được cảnh báo</p>
                  <p className={s.cardDesc}>
                    Trên <span data-count="5.8" data-decimals="1">5,8</span> triệu lượt cảnh báo, bảo vệ gần{" "}
                    <span data-count="7200">7.200</span> tỷ đồng, sau khoảng một năm vận hành.
                  </p>
                  <p className={s.cite}>
                    Ông Hoàng Minh Tiến, Phó Cục trưởng Cục CNTT, NHNN. Nguồn: Thời báo Ngân hàng, 18/11/2026. Số liệu
                    của SIMO, không phải của MIRA.
                  </p>
                </aside>
                <p className={s.gap} data-reveal="">
                  Cảnh báo đúng lúc thì người dùng dừng lại. MIRA thêm lý do cụ thể, kể cả với tài khoản{" "}
                  <b>chưa ai báo cáo</b>, như ca này.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5 · Sản phẩm */}
        <section id="san-pham" className={`${s.section} ${s.gridSection}`} aria-labelledby="product-h">
          <div className={s.gridBgLight} aria-hidden />
          <div className={s.wrap}>
            <div className={s.productHead}>
              <div>
                <Kicker>Sản phẩm</Kicker>
                <h2 id="product-h" className={s.h2} data-reveal="">
                  Bằng chứng, không phải lời đe dọa.
                </h2>
              </div>
              <p className={s.lede} data-reveal="">
                MIRA hiện tên thật và loại tài khoản người nhận ngay trên màn Xác nhận, nói rõ vì sao đáng ngờ, rồi để
                người dùng tự quyết.
              </p>
            </div>
            <div className={s.phones} data-stagger="flip">
              <figure data-tilt="" data-spot="">
                <Phone src="/pitch/confirm-safe.jpg" alt="Màn Xác nhận: MIRA báo Giao dịch an toàn cho PHAM HAI QUAN" />
                <figcaption>
                  <b className={s.capSafe}>An toàn: đi thẳng</b>
                  “PHAM HAI QUAN” chứa chữ “hải quan” nhưng là tên người thật. MIRA không báo nhầm.
                </figcaption>
              </figure>
              <figure data-tilt="" data-spot="">
                <Phone
                  src="/pitch/confirm-shipper.jpg"
                  alt="Màn Xác nhận: MIRA cần kiểm tra, tên tổng đài nhưng là tài khoản cá nhân"
                />
                <figcaption>
                  <b className={s.capWarn}>Cần kiểm tra: giải thích</b>
                  Bạn ghi “Tong dai Giao Hang Tiet Kiem” nhưng đây là tài khoản cá nhân, mới hoạt động.
                </figcaption>
              </figure>
              <figure data-tilt="" data-spot="">
                <Phone
                  src="/pitch/cooling-police.jpg"
                  alt="Màn cảnh báo khóa 15 giây với hồ sơ người nhận và nút Không chuyển nữa"
                />
                <figcaption>
                  <b className={s.capCrit}>Nguy hiểm: khóa 15 giây</b>
                  Phải đọc hồ sơ người nhận và tích xác nhận mới mở được. Nút chính là “Không chuyển nữa”.
                </figcaption>
              </figure>
            </div>
            <div className={s.scale} data-stagger="" aria-label="Thang 5 mức xử lý theo điểm rủi ro">
              {TIERS.map((t) => (
                <div key={t.range} className={s[`tier_${t.tone}`]} style={{ flexGrow: t.grow }}>
                  <b>
                    {t.range} · {t.name}
                  </b>
                  <span>{t.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6 · Cơ chế */}
        <section id="co-che" className={`${s.section} ${s.alt}`} aria-labelledby="mech-h">
          <div className={s.wrap}>
            <Kicker>Cơ chế</Kicker>
            <h2 id="mech-h" className={s.h2} data-reveal="">
              Rủi ro nằm ở tài khoản nhận, và đo được.
            </h2>
            <div className={s.mechGrid}>
              <div className={s.flow} data-stagger="">
                <div className={s.step}>
                  <p className={s.stepN}>
                    Cổng 1<small>Danh sách đen</small>
                  </p>
                  <p>
                    Tài khoản trong danh sách đen SIMO → <b>100 điểm, chặn</b>, số dư giữ nguyên.
                  </p>
                </div>
                <div className={s.step}>
                  <p className={s.stepN}>
                    Cổng 2<small>Luồng xanh</small>
                  </p>
                  <p>
                    Đối tác đã xác thực, pháp nhân lâu năm, người quen tin cậy, tự chuyển về tài khoản chính chủ →{" "}
                    <b>0 điểm</b>.
                  </p>
                </div>
                <div className={s.step}>
                  <p className={s.stepN}>
                    3 nhóm tín hiệu<small>cộng lại</small>
                  </p>
                  <p>
                    <b>A</b> dòng tiền kiểu tài khoản trung gian (0–45) · <b>B</b> tài khoản mới, báo cáo cộng đồng, số
                    lạ ngoài danh bạ (0–40) · <b>C</b> giả danh, lệch tên, link độc (0–35)
                  </p>
                </div>
                <div className={s.step}>
                  <p className={s.stepN}>
                    Ngưỡng sàn<small>65 · 85</small>
                  </p>
                  <p>Bằng chứng nặng thì điểm không được thấp hơn sàn, kể cả khi tổng còn thấp.</p>
                </div>
              </div>
              <div className={s.ledger} data-stagger="">
                <div className={`${s.row} ${s.rowHead}`}>
                  <span>Ca “Giả Công an”: chuyển 2.500.000đ qua MB Bank</span>
                  <span className={s.pts}>điểm</span>
                </div>
                <div className={s.row}>
                  <span>
                    A · Dòng tiền<small>tài khoản mới nhận 62 triệu trong 60 phút</small>
                  </span>
                  <span className={s.pts}>+20</span>
                </div>
                <div className={s.row}>
                  <span>
                    B · Hồ sơ<small>tài khoản mới hoạt động gần đây, chưa có báo cáo</small>
                  </span>
                  <span className={s.pts}>+15</span>
                </div>
                <div className={s.row}>
                  <span>
                    C · Giả danh<small>tên cơ quan trên tài khoản cá nhân, lời nhắn “tạm giữ, xác minh”</small>
                  </span>
                  <span className={s.pts}>+35</span>
                </div>
                <div className={`${s.row} ${s.rowSum}`}>
                  <span>Cộng</span>
                  <span className={s.pts}>70</span>
                </div>
                <div className={s.row}>
                  <span>Sàn: tài khoản mới đã nhận tiền lớn</span>
                  <span className={s.pts}>→ 85</span>
                </div>
                <div className={`${s.row} ${s.rowTotal}`}>
                  <span>Khóa 15 giây</span>
                  <span className={s.pts}>85</span>
                </div>
              </div>
            </div>
            <p className={s.src}>
              Kết quả chạy thật của engine trong bản demo. Dữ liệu NAPAS, SIMO, CoP là giả lập theo đúng các trường dữ
              liệu ví và ngân hàng đang có; BTC không cấp API thật.
            </p>
          </div>
        </section>

        {/* 7 · Luật, AI, người dùng */}
        <section id="ai" className={`${s.section} ${s.dark}`} aria-labelledby="ai-h">
          <div className={s.wrap}>
            <Kicker>Human centered, AI powered</Kicker>
            <h2 id="ai-h" className={s.h2} data-reveal="">
              Luật tính điểm. AI giải thích. Người dùng quyết định.
            </h2>
            <div className={s.lanes} data-stagger="">
              <div className={s.lane} data-spot="">
                <h3>Luật</h3>
                <p className={s.laneWhat}>TypeScript, tất định</p>
                <ul>
                  <li>Chấm điểm 0–100 và chọn mức xử lý</li>
                  <li>Cùng đầu vào, luôn cùng kết quả, kiểm tra lại được</li>
                  <li className={s.no}>Không gọi mạng, không phụ thuộc AI</li>
                </ul>
              </div>
              <div className={s.lane} data-spot="">
                <h3 className={s.laneAi}>AI · Gemini</h3>
                <p className={s.laneWhat}>Giải thích, trả lời</p>
                <ul>
                  <li>Nhận bằng chứng đã tính sẵn, viết lời giải thích tiếng Việt dễ hiểu</li>
                  <li>Trả lời câu hỏi, quét tin nhắn và link người dùng dán vào</li>
                  <li className={s.no}>Không được đổi điểm hay mở khóa giao dịch</li>
                </ul>
              </div>
              <div className={s.lane} data-spot="">
                <h3>Người dùng</h3>
                <p className={s.laneWhat}>Người quyết định cuối</p>
                <ul>
                  <li>Đọc hồ sơ người nhận</li>
                  <li>Dừng lại, báo cáo lừa đảo, hoặc vẫn chuyển sau 15 giây</li>
                  <li>Mỗi báo cáo đẩy tài khoản đó lên mức cảnh báo cao hơn cho người chuyển tiếp theo</li>
                </ul>
              </div>
            </div>
            <div className={s.guards} data-stagger="">
              <div>
                <b>AI lỗi hay chậm</b>
                Quá 3,5 giây thì dùng câu giải thích soạn sẵn. Điểm và mức xử lý giữ nguyên.
              </div>
              <div>
                <b>Chống chèn lệnh</b>
                Tin nhắn dán vào được làm sạch trước khi tới AI.
              </div>
              <div>
                <b>Link độc</b>
                Hiện dạng chữ thường, không bấm được.
              </div>
              <div>
                <b>Không đọc lén</b>
                MIRA chỉ xem thông tin chuyển tiền và nội dung bạn tự dán vào chat.
              </div>
            </div>
          </div>
        </section>

        {/* 8 · Kiểm thử */}
        <section id="kiem-thu" className={s.section} aria-labelledby="test-h">
          <div className={s.wrap}>
            <Kicker>Kiểm thử nội bộ</Kicker>
            <h2 id="test-h" className={s.h2} data-reveal="">
              150 giao dịch hợp lệ. Không một lần báo nhầm.
            </h2>
            <div className={s.testGrid}>
              <div className={s.tableWrap} data-reveal="">
                <table className={s.table}>
                  <thead>
                    <tr>
                      <th scope="col">Bộ kịch bản</th>
                      <th scope="col" className={s.r}>
                        Hợp lệ đi thẳng
                      </th>
                      <th scope="col" className={s.r}>
                        Lừa đảo bị cảnh báo
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Tiếng Việt có dấu", "chuyển khoản thường ngày và các thủ đoạn phổ biến"],
                      ["Chuyển NAPAS, gõ không dấu", "giả cơ quan, giả shipper, tài khoản trung gian"],
                      ["Tự phản biện", "chèn ký tự, tên thật “PHAM HAI QUAN”, ví bạn bè bị chiếm, Punycode"],
                    ].map(([t, d]) => (
                      <tr key={t}>
                        <td>
                          {t}
                          <small>{d}</small>
                        </td>
                        <td className={s.r}>50 / 50</td>
                        <td className={s.r}>50 / 50</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Tổng 300 kịch bản</td>
                      <td className={s.r}>150 / 150</td>
                      <td className={s.r}>150 / 150</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div>
                <div className={s.ledger} data-stagger="">
                  <div className={`${s.row} ${s.rowHead}`}>
                    <span>150 ca lừa đảo được xử lý ra sao</span>
                    <span className={s.pts}>ca</span>
                  </div>
                  <div className={s.row}>
                    <span>Khóa 15 giây</span>
                    <span className={s.pts}>86</span>
                  </div>
                  <div className={s.row}>
                    <span>Cảnh báo kèm bằng chứng</span>
                    <span className={s.pts}>44</span>
                  </div>
                  <div className={s.row}>
                    <span>Chặn (danh sách đen)</span>
                    <span className={s.pts}>20</span>
                  </div>
                  <div className={`${s.row} ${s.rowTotal}`}>
                    <span>
                      Thời gian chấm, trung vị<small>p95 0,16 ms · chậm nhất 1,4 ms</small>
                    </span>
                    <span className={s.pts}>0,05 ms</span>
                  </div>
                </div>
                <p className={s.limit} data-reveal="">
                  <b>Giới hạn</b>
                  300 kịch bản do nhóm tự xây dựng, dữ liệu giả lập, chạy tự động cùng 99 bài kiểm thử trong{" "}
                  <code>npm test</code>. Kết quả cho thấy engine làm đúng thiết kế, chưa phải độ chính xác trên giao dịch
                  thật. Thời gian đo trên laptop (Node 24, Intel i5-13420H).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 9 · Lộ trình */}
        <section id="lo-trinh" className={`${s.section} ${s.alt}`} aria-labelledby="road-h">
          <div className={s.wrap}>
            <Kicker>Từ bản demo tới ví thật</Kicker>
            <h2 id="road-h" className={s.h2} data-reveal="">
              Phần còn thiếu là dữ liệu thật, không phải ý tưởng.
            </h2>
            <ol className={s.road} data-stagger="flip">
              <li className={s.roadNow} data-spot="" data-tilt="">
                <p className={s.roadLab}>Đã chạy</p>
                <h3>Bản demo online</h3>
                <ul>
                  <li>Engine 5 mức xử lý</li>
                  <li>Hồ sơ người nhận, khóa 15 giây</li>
                  <li>Nhận ra số lạ ngoài Danh bạ điện thoại</li>
                  <li>AI giải thích, chat, ra lệnh bằng giọng nói</li>
                  <li>Báo cáo lừa đảo từ cộng đồng</li>
                  <li>
                    <span data-count="99">99</span> bài kiểm thử tự động
                  </li>
                </ul>
              </li>
              <li data-spot="" data-tilt="">
                <p className={s.roadLab}>Bước 1 · chưa làm</p>
                <h3>Nối dữ liệu thật</h3>
                <p>Tra tên thụ hưởng qua NAPAS, danh sách SIMO, đồ thị giao dịch của ví thay cho dữ liệu giả lập.</p>
              </li>
              <li data-spot="" data-tilt="">
                <p className={s.roadLab}>Bước 2 · chưa làm</p>
                <h3>Chạy ẩn, đo thật</h3>
                <p>Chấm điểm song song nhưng không hiện cho người dùng. Đo tỷ lệ báo nhầm và bắt trúng theo từng mức.</p>
              </li>
              <li data-spot="" data-tilt="">
                <p className={s.roadLab}>Bước 3 · chưa làm</p>
                <h3>Chỉnh ngưỡng, bật dần</h3>
                <p>Hiệu chỉnh ngưỡng 65 / 85 theo số đo, rồi mở dần theo nhóm người dùng.</p>
              </li>
            </ol>
            <p className={s.ask} data-reveal="">
              Điều MIRA cần: <b>được chạy ẩn trên dữ liệu giao dịch thật</b> để thay số kiểm thử nội bộ bằng số đo thực
              tế.
            </p>
          </div>
        </section>

        {/* 10 · Dùng thử ngay */}
        <section id="dung-thu" className={`${s.section} ${s.dark}`} aria-labelledby="try-h" data-star-canvas="">
          <div className={s.wrap}>
            <div className={s.tryGrid}>
              <div>
                <Kicker>Dùng thử ngay, không cần đăng nhập</Kicker>
                <h2 id="try-h" className={s.h2} data-reveal="">
                  Đừng để người dùng một mình ở 10 giây cuối.
                </h2>
                <ol className={s.howto} data-stagger="">
                  <li>
                    Trên màn hình điện thoại giả lập, mở app <b>MoMo</b>.
                  </li>
                  <li>
                    Bấm <b>Chuyển tiền</b>. Khi app hỏi quyền đọc Danh bạ, chọn theo ý bạn.
                  </li>
                  <li>
                    Chọn một kịch bản có sẵn bên dưới, bấm <b>Tiếp tục</b> và xem MIRA nói gì.
                  </li>
                  <li>
                    Hoặc chạm nút tròn <b>MIRA</b> để hỏi, dán tin nhắn hay đường link đáng ngờ.
                  </li>
                </ol>
                <div data-reveal="">
                  <TryButton big>Mở sản phẩm</TryButton>
                </div>
              </div>
              <figure className={s.tryFig} data-reveal="side" data-tilt="">
                <Phone src="/pitch/home.jpg" alt="Màn hình chính điện thoại giả lập với app Danh Bạ và MoMo" />
              </figure>
            </div>

            <h3 className={s.h3} data-reveal="">6 kịch bản có sẵn trong màn Chuyển tiền</h3>
            <div className={s.tableWrap} data-reveal="">
              <table className={`${s.table} ${s.tableDark}`}>
                <thead>
                  <tr>
                    <th scope="col">Kịch bản (tên nút)</th>
                    <th scope="col">Tình huống</th>
                    <th scope="col">MIRA làm gì</th>
                  </tr>
                </thead>
                <tbody>
                  {SCENARIOS.map((sc) => (
                    <tr key={sc.name}>
                      <td className={s.scName}>{sc.name}</td>
                      <td>{sc.story}</td>
                      <td>
                        <span className={`${s.dot} ${s[`dot_${sc.tone}`]}`} aria-hidden />
                        {sc.result}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={s.notes} data-stagger="">
              <p>
                <b>Dữ liệu giả lập.</b> Ví, tài khoản, NAPAS, SIMO và báo cáo cộng đồng đều là dữ liệu mẫu. Không có
                tiền thật.
              </p>
              <p>
                <b>AI chỉ giải thích.</b> Điểm rủi ro do bộ luật tính. Khi AI chậm, MIRA dùng câu mẫu, điểm không đổi.
              </p>
              <p>
                <b>Làm lại từ đầu:</b> trong app MoMo, tab Tôi → Khôi phục mẫu.
              </p>
            </div>
          </div>
        </section>

        {/* 11 · Đội ngũ thực hiện (style Judging Panel MoMo TechDay) */}
        <section id="doi-ngu" className={`${s.section} ${s.teamSection}`} aria-labelledby="team-h">
          <div className={s.wrap}>
            <div className={s.teamHead} data-reveal="">
              <Kicker>VeryHuman · MoMo Tech Contest 2026</Kicker>
              <h2 id="team-h" className={s.h2}>
                Đội ngũ thực hiện
              </h2>
            </div>

            <div className={s.peopleGrid} data-stagger="flip">
              {TEAM_MEMBERS.map((m) => (
                <article key={m.name} className={s.person}>
                  <div className={s.personStage}>
                    <div className={s.personCutout}>
                      <Image
                        src={m.photo}
                        alt={m.name}
                        width={400}
                        height={400}
                        unoptimized
                        className={s.personPhoto}
                      />
                    </div>
                  </div>
                  <h3 className={s.personName}>{m.name}</h3>
                  <p className={s.personRole}>{m.role}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 12 · Footer */}
        <footer className={`${s.dark} ${s.footer}`}>
          <div className={`${s.wrap} ${s.footBar} ${s.footBarClean}`}>
            <div className={s.teamLogo}>
              <Image src="/pitch/momo-logo.svg" alt="MoMo" width={36} height={36} unoptimized />
              <span>MoMo MIRA · VeryHuman</span>
            </div>
            <Link href={APP_HREF}>Dùng thử sản phẩm →</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
