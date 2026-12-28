#pragma once
// The browser's own sin, cos, tan, atan, atan2, asin and acos (V8's ieee754, which is
// fdlibm), so the port rounds every last digit the way the web game does. The C
// library's versions differ in the last bit for a few percent of inputs, and over a
// long match those bits decide close calls (which fighter is nearest, which way a
// 180-degree turn blends). Checked bit for bit against Node in core-tests.
//
// Derived from fdlibm 5.3 (Sun Microsystems):
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
// Developed at SunPro, a Sun Microsystems, Inc. business.
// Permission to use, copy, modify, and distribute this software is freely granted,
// provided that this notice is preserved.
#include <cmath>
#include <cstdint>
#include <cstring>

namespace tttc {
namespace js {

namespace fd {
inline int32_t hi(double x) { uint64_t u; std::memcpy(&u, &x, 8); return static_cast<int32_t>(u >> 32); }
inline uint32_t lo(double x) { uint64_t u; std::memcpy(&u, &x, 8); return static_cast<uint32_t>(u); }
inline double make(int32_t h, uint32_t l) { const uint64_t u = (static_cast<uint64_t>(static_cast<uint32_t>(h)) << 32) | l; double d; std::memcpy(&d, &u, 8); return d; }
inline double withLow(double x, uint32_t l) { return make(hi(x), l); }
inline double withHigh(double x, int32_t h) { return make(h, lo(x)); }

inline double kernelSin(double x, double y, int iy) {
	constexpr double half = 5.00000000000000000000e-01, S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03,
		S3 = -1.98412698298579493134e-04, S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
	const int32_t ix = hi(x) & 0x7fffffff;
	if (ix < 0x3e400000) { if (static_cast<int>(x) == 0) return x; }
	const double z = x * x, v = z * x, r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
	if (iy == 0) return x + v * (S1 + z * r);
	return x - ((z * (half * y - v * r) - y) - v * S1);
}

inline double kernelCos(double x, double y) {
	constexpr double one = 1.0, C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
		C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
	const int32_t ix = hi(x) & 0x7fffffff;
	if (ix < 0x3e400000) { if (static_cast<int>(x) == 0) return one; }
	const double z = x * x, r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
	if (ix < 0x3FD33333) return one - (0.5 * z - (z * r - x * y));
	const double qx = ix > 0x3fe90000 ? 0.28125 : make(ix - 0x00200000, 0);
	const double hz = 0.5 * z - qx, a = one - qx;
	return a - (hz - (z * r - x * y));
}

inline double kernelTan(double x, double y, int iy) {
	static const double T[] = {3.33333333333334091986e-01, 1.33333333333201242699e-01, 5.39682539762260521377e-02, 2.18694882948595424599e-02,
		8.86323982359930005737e-03, 3.59207910759131235356e-03, 1.45620945432529025516e-03, 5.88041240820264096874e-04, 2.46463134818469906812e-04,
		7.81794442939557092300e-05, 7.14072491382608190305e-05, -1.85586374855275456654e-05, 2.59073051863633712884e-05};
	constexpr double one = 1.0, pio4 = 7.85398163397448278999e-01, pio4lo = 3.06161699786838301793e-17;
	double z, r, v, w, s;
	const int32_t hx = hi(x), ix = hx & 0x7fffffff;
	if (ix < 0x3e300000) {
		if (static_cast<int>(x) == 0) {
			if (((static_cast<uint32_t>(ix) | lo(x)) | static_cast<uint32_t>(iy + 1)) == 0) return one / std::fabs(x);
			if (iy == 1) return x;
			double a, t; z = w = x + y; z = withLow(z, 0); v = y - (z - x); t = a = -one / w; t = withLow(t, 0); s = one + t * z;
			return t + a * (s + t * v);
		}
	}
	if (ix >= 0x3FE59428) { if (hx < 0) { x = -x; y = -y; } z = pio4 - x; w = pio4lo - y; x = z + w; y = 0.0; }
	z = x * x; w = z * z;
	r = T[1] + w * (T[3] + w * (T[5] + w * (T[7] + w * (T[9] + w * T[11]))));
	v = z * (T[2] + w * (T[4] + w * (T[6] + w * (T[8] + w * (T[10] + w * T[12])))));
	s = z * x; r = y + z * (s * (r + v) + y); r += T[0] * s; w = x + r;
	if (ix >= 0x3FE59428) { v = static_cast<double>(iy); return static_cast<double>(1 - ((hx >> 30) & 2)) * (v - 2.0 * (x - (w * w / (w + v) - r))); }
	if (iy == 1) return w;
	double a, t; z = withLow(w, 0); v = r - (z - x); t = a = -1.0 / w; t = withLow(t, 0); s = 1.0 + t * z;
	return t + a * (s + t * v);
}

// Argument reduction for |x| up to 2^19 * pi/2; larger arguments are outside the game.
// Returns n with x = n*pi/2 + y[0] + y[1], or INT32_MIN when x is too large.
inline int32_t remPio2(double x, double* y) {
	static const int32_t npio2_hw[] = {0x3FF921FB, 0x400921FB, 0x4012D97C, 0x401921FB, 0x401F6A7A, 0x4022D97C, 0x4025FDBB, 0x402921FB, 0x402C463A, 0x402F6A7A,
		0x4031475C, 0x4032D97C, 0x40346B9C, 0x4035FDBB, 0x40378FDB, 0x403921FB, 0x403AB41B, 0x403C463A, 0x403DD85A, 0x403F6A7A, 0x40407E4C, 0x4041475C,
		0x4042106C, 0x4042D97C, 0x4043A28C, 0x40446B9C, 0x404534AC, 0x4045FDBB, 0x4046C6CB, 0x40478FDB, 0x404858EB, 0x404921FB};
	constexpr double half = 5.0e-01, invpio2 = 6.36619772367581382433e-01, pio2_1 = 1.57079632673412561417e+00, pio2_1t = 6.07710050650619224932e-11,
		pio2_2 = 6.07710050630396597660e-11, pio2_2t = 2.02226624879595063154e-21, pio2_3 = 2.02226624871116645580e-21, pio2_3t = 8.47842766036889956997e-32;
	const int32_t hx = hi(x), ix = hx & 0x7fffffff;
	if (ix <= 0x3fe921fb) { y[0] = x; y[1] = 0; return 0; }
	if (ix < 0x4002d97c) {
		double z;
		if (hx > 0) {
			z = x - pio2_1;
			if (ix != 0x3ff921fb) { y[0] = z - pio2_1t; y[1] = (z - y[0]) - pio2_1t; }
			else { z -= pio2_2; y[0] = z - pio2_2t; y[1] = (z - y[0]) - pio2_2t; }
			return 1;
		}
		z = x + pio2_1;
		if (ix != 0x3ff921fb) { y[0] = z + pio2_1t; y[1] = (z - y[0]) + pio2_1t; }
		else { z += pio2_2; y[0] = z + pio2_2t; y[1] = (z - y[0]) + pio2_2t; }
		return -1;
	}
	if (ix <= 0x413921fb) {
		double t = std::fabs(x);
		const int32_t n = static_cast<int32_t>(t * invpio2 + half);
		const double fn = static_cast<double>(n);
		double r = t - fn * pio2_1, w = fn * pio2_1t;
		if (n < 32 && ix != npio2_hw[n - 1]) y[0] = r - w;
		else {
			const int32_t j = ix >> 20; y[0] = r - w;
			int32_t i = j - ((static_cast<uint32_t>(hi(y[0])) >> 20) & 0x7ff);
			if (i > 16) {
				t = r; w = fn * pio2_2; r = t - w; w = fn * pio2_2t - ((t - r) - w); y[0] = r - w;
				i = j - ((static_cast<uint32_t>(hi(y[0])) >> 20) & 0x7ff);
				if (i > 49) { t = r; w = fn * pio2_3; r = t - w; w = fn * pio2_3t - ((t - r) - w); y[0] = r - w; }
			}
		}
		y[1] = (r - y[0]) - w;
		if (hx < 0) { y[0] = -y[0]; y[1] = -y[1]; return -n; }
		return n;
	}
	return INT32_MIN;
}
} // namespace fd

inline double sin(double x) {
	const int32_t ix = fd::hi(x) & 0x7fffffff;
	if (ix <= 0x3fe921fb) return fd::kernelSin(x, 0, 0);
	if (ix >= 0x7ff00000) return x - x;
	double y[2]; const int32_t n = fd::remPio2(x, y);
	if (n == INT32_MIN) return std::sin(x);
	switch (n & 3) { case 0: return fd::kernelSin(y[0], y[1], 1); case 1: return fd::kernelCos(y[0], y[1]); case 2: return -fd::kernelSin(y[0], y[1], 1); default: return -fd::kernelCos(y[0], y[1]); }
}
inline double cos(double x) {
	const int32_t ix = fd::hi(x) & 0x7fffffff;
	if (ix <= 0x3fe921fb) return fd::kernelCos(x, 0);
	if (ix >= 0x7ff00000) return x - x;
	double y[2]; const int32_t n = fd::remPio2(x, y);
	if (n == INT32_MIN) return std::cos(x);
	switch (n & 3) { case 0: return fd::kernelCos(y[0], y[1]); case 1: return -fd::kernelSin(y[0], y[1], 1); case 2: return -fd::kernelCos(y[0], y[1]); default: return fd::kernelSin(y[0], y[1], 1); }
}
inline double tan(double x) {
	const int32_t ix = fd::hi(x) & 0x7fffffff;
	if (ix <= 0x3fe921fb) return fd::kernelTan(x, 0, 1);
	if (ix >= 0x7ff00000) return x - x;
	double y[2]; const int32_t n = fd::remPio2(x, y);
	if (n == INT32_MIN) return std::tan(x);
	return fd::kernelTan(y[0], y[1], 1 - ((n & 1) << 1));
}

inline double atan(double x) {
	static const double atanhi[] = {4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00};
	static const double atanlo[] = {2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17};
	static const double aT[] = {3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
		9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02, 4.97687799461593236017e-02,
		-3.65315727442169155270e-02, 1.62858201153657823623e-02};
	constexpr double one = 1.0, huge = 1.0e300;
	int id;
	const int32_t hx = fd::hi(x), ix = hx & 0x7fffffff;
	if (ix >= 0x44100000) {
		if (ix > 0x7ff00000 || (ix == 0x7ff00000 && fd::lo(x) != 0)) return x + x;
		return hx > 0 ? atanhi[3] + atanlo[3] : -atanhi[3] - atanlo[3];
	}
	if (ix < 0x3fdc0000) {
		if (ix < 0x3e400000) { if (huge + x > one) return x; }
		id = -1;
	} else {
		x = std::fabs(x);
		if (ix < 0x3ff30000) {
			if (ix < 0x3fe60000) { id = 0; x = (2.0 * x - one) / (2.0 + x); }
			else { id = 1; x = (x - one) / (x + one); }
		} else {
			if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (one + 1.5 * x); }
			else { id = 3; x = -1.0 / x; }
		}
	}
	const double z = x * x, w = z * z;
	const double s1 = z * (aT[0] + w * (aT[2] + w * (aT[4] + w * (aT[6] + w * (aT[8] + w * aT[10])))));
	const double s2 = w * (aT[1] + w * (aT[3] + w * (aT[5] + w * (aT[7] + w * aT[9]))));
	if (id < 0) return x - x * (s1 + s2);
	const double r = atanhi[id] - ((x * (s1 + s2) - atanlo[id]) - x);
	return hx < 0 ? -r : r;
}

inline double atan2(double y, double x) {
	constexpr double tiny = 1.0e-300, zero = 0.0, pi_o_4 = 7.8539816339744827900E-01, pi_o_2 = 1.5707963267948965580E+00,
		pi = 3.1415926535897931160E+00, pi_lo = 1.2246467991473531772E-16;
	const int32_t hx = fd::hi(x), ix = hx & 0x7fffffff, hy = fd::hi(y), iy = hy & 0x7fffffff;
	const uint32_t lx = fd::lo(x), ly = fd::lo(y);
	if ((static_cast<uint32_t>(ix) | ((lx | (0u - lx)) >> 31)) > 0x7ff00000u || (static_cast<uint32_t>(iy) | ((ly | (0u - ly)) >> 31)) > 0x7ff00000u) return x + y;
	if (((static_cast<uint32_t>(hx) - 0x3ff00000u) | lx) == 0) return atan(y);
	int m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
	if ((static_cast<uint32_t>(iy) | ly) == 0) { switch (m) { case 0: case 1: return y; case 2: return pi + tiny; default: return -pi - tiny; } }
	if ((static_cast<uint32_t>(ix) | lx) == 0) return hy < 0 ? -pi_o_2 - tiny : pi_o_2 + tiny;
	if (ix == 0x7ff00000) {
		if (iy == 0x7ff00000) { switch (m) { case 0: return pi_o_4 + tiny; case 1: return -pi_o_4 - tiny; case 2: return 3.0 * pi_o_4 + tiny; default: return -3.0 * pi_o_4 - tiny; } }
		switch (m) { case 0: return zero; case 1: return -zero; case 2: return pi + tiny; default: return -pi - tiny; }
	}
	if (iy == 0x7ff00000) return hy < 0 ? -pi_o_2 - tiny : pi_o_2 + tiny;
	const int32_t k = (iy - ix) >> 20;
	double z;
	if (k > 60) { z = pi_o_2 + 0.5 * pi_lo; m &= 1; }
	else if (hx < 0 && k < -60) z = 0.0;
	else z = atan(std::fabs(y / x));
	switch (m) {
		case 0: return z;
		case 1: return -z;
		case 2: return pi - (z - pi_lo);
		default: return (z - pi_lo) - pi;
	}
}

namespace fd {
constexpr double pS0 = 1.66666666666666657415e-01, pS1 = -3.25565818622400915405e-01, pS2 = 2.01212532134862925881e-01, pS3 = -4.00555345006794114027e-02,
	pS4 = 7.91534994289814532176e-04, pS5 = 3.47933107596021167570e-05, qS1 = -2.40339491173441421878e+00, qS2 = 2.02094576023350569471e+00,
	qS3 = -6.88283971605453293030e-01, qS4 = 7.70381505559019352791e-02;
}

inline double asin(double x) {
	using namespace fd;
	constexpr double one = 1.0, huge = 1.0e300, pio2_hi = 1.57079632679489655800e+00, pio2_lo = 6.12323399573676603587e-17, pio4_hi = 7.85398163397448278999e-01;
	double t, w, p, q, c, r, s;
	const int32_t hx = fd::hi(x), ix = hx & 0x7fffffff;
	if (ix >= 0x3ff00000) {
		if (((static_cast<uint32_t>(ix) - 0x3ff00000u) | fd::lo(x)) == 0) return x * pio2_hi + x * pio2_lo;
		return (x - x) / (x - x);
	} else if (ix < 0x3fe00000) {
		if (ix < 0x3e400000) { if (huge + x > one) return x; }
		t = x * x;
		p = t * (pS0 + t * (pS1 + t * (pS2 + t * (pS3 + t * (pS4 + t * pS5)))));
		q = one + t * (qS1 + t * (qS2 + t * (qS3 + t * qS4)));
		w = p / q;
		return x + x * w;
	}
	w = one - std::fabs(x); t = w * 0.5;
	p = t * (pS0 + t * (pS1 + t * (pS2 + t * (pS3 + t * (pS4 + t * pS5)))));
	q = one + t * (qS1 + t * (qS2 + t * (qS3 + t * qS4)));
	s = std::sqrt(t);
	if (ix >= 0x3FEF3333) { w = p / q; t = pio2_hi - (2.0 * (s + s * w) - pio2_lo); }
	else {
		w = withLow(s, 0); c = (t - w * w) / (s + w); r = p / q;
		p = 2.0 * s * r - (pio2_lo - 2.0 * c); q = pio4_hi - 2.0 * w; t = pio4_hi - (p - q);
	}
	return hx > 0 ? t : -t;
}

inline double acos(double x) {
	using namespace fd;
	constexpr double one = 1.0, pi = 3.14159265358979311600e+00, pio2_hi = 1.57079632679489655800e+00, pio2_lo = 6.12323399573676603587e-17;
	double z, p, q, r, w, s, c, df;
	const int32_t hx = fd::hi(x), ix = hx & 0x7fffffff;
	if (ix >= 0x3ff00000) {
		if (((static_cast<uint32_t>(ix) - 0x3ff00000u) | fd::lo(x)) == 0) return hx > 0 ? 0.0 : pi + 2.0 * pio2_lo;
		return (x - x) / (x - x);
	}
	if (ix < 0x3fe00000) {
		if (ix <= 0x3c600000) return pio2_hi + pio2_lo;
		z = x * x;
		p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
		q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
		r = p / q;
		return pio2_hi - (x - (pio2_lo - x * r));
	} else if (hx < 0) {
		z = (one + x) * 0.5;
		p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
		q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
		s = std::sqrt(z); r = p / q; w = r * s - pio2_lo;
		return pi - 2.0 * (s + w);
	}
	z = (one - x) * 0.5; s = std::sqrt(z); df = withLow(s, 0); c = (z - df * df) / (s + df);
	p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
	q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
	r = p / q; w = r * s + c;
	return 2.0 * (df + w);
}

} // namespace js
} // namespace tttc
