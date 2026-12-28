#include "TTTCSkin.h"
#include <cstring>
#include <cctype>

namespace tttc {

std::string boneKey(const std::string& name) {
	std::string k;
	for (char c : name) if (std::isalnum(static_cast<unsigned char>(c))) k.push_back(char(std::tolower(static_cast<unsigned char>(c))));
	return k;
}

namespace {
struct Cursor {
	const uint8_t* p; size_t left; bool bad = false;
	bool take(void* dst, size_t n) { if (n > left) { bad = true; return false; } std::memcpy(dst, p, n); p += n; left -= n; return true; }
	uint32_t u32() { uint32_t v = 0; take(&v, 4); return v; }  // files are little-endian, as every Apple and desktop CPU
	uint8_t u8() { uint8_t v = 0; take(&v, 1); return v; }
	template <class T> void array(std::vector<T>& v, size_t n) { if (n * sizeof(T) > left) { bad = true; return; } v.resize(n); take(v.data(), n * sizeof(T)); }
};
// three.js Matrix4.multiplyMatrices(a, b), column-major.
void mul(const Mat4& a, const Mat4& b, Mat4& out) {
	for (int row = 0; row < 4; row++) for (int col = 0; col < 4; col++)
		out.e[col * 4 + row] = a.e[row] * b.e[col * 4] + a.e[4 + row] * b.e[col * 4 + 1] + a.e[8 + row] * b.e[col * 4 + 2] + a.e[12 + row] * b.e[col * 4 + 3];
}
}

bool SkinData::parse(const uint8_t* bytes, size_t size, SkinData& out, std::string* error) {
	auto fail = [&](const char* why) { if (error) *error = why; return false; };
	out = SkinData();
	Cursor c{bytes, size};
	char magic[4] = {};
	if (!c.take(magic, 4) || std::memcmp(magic, "TTSK", 4) != 0) return fail("not a skin file");
	if (c.u32() != 1) return fail("unknown skin file version");
	const uint32_t V = c.u32(), B = c.u32();
	if (V == 0 || V > 1000000 || B == 0 || B > 1024) return fail("bad counts");
	out.vertexCount = V;
	for (uint32_t i = 0; i < B; i++) {
		const uint8_t n = c.u8(); std::string name(n, ' ');
		if (!c.take(name.data(), n)) return fail("truncated bone name");
		float m[16]; if (!c.take(m, sizeof m)) return fail("truncated bind matrix");
		Mat4 mm; for (int k = 0; k < 16; k++) mm.e[k] = m[k];
		out.boneNames.push_back(name); out.inverseBind.push_back(mm);
	}
	c.array(out.positions, size_t(V) * 3); c.array(out.normals, size_t(V) * 3); c.array(out.joints, size_t(V) * 4);
	c.array(out.weights, size_t(V) * 4); c.array(out.colors, size_t(V) * 3);
	if (c.u8()) c.array(out.uvs, size_t(V) * 2);
	const uint32_t parts = c.u32();
	if (parts > 16) return fail("bad triangle groups");
	for (uint32_t i = 0; i < parts; i++) {
		SkinTriangles t; t.material = c.u8(); const uint32_t n = c.u32();
		if (n % 3 || n > 30000000) return fail("bad triangle count");
		c.array(t.indices, n);
		for (uint32_t ix : t.indices) if (ix >= V) return fail("triangle index out of range");
		out.triangles.push_back(std::move(t));
	}
	const uint32_t tex = c.u32();
	c.array(out.texture, tex);
	if (c.bad) return fail("truncated skin file");
	for (uint16_t j : out.joints) if (j >= B) return fail("bone index out of range");
	// GLTFLoader normalises skin weights (SkinnedMesh.normalizeSkinWeights).
	for (uint32_t v = 0; v < V; v++) {
		float* w = &out.weights[v * 4];
		const double sum = std::abs(double(w[0])) + std::abs(double(w[1])) + std::abs(double(w[2])) + std::abs(double(w[3]));
		const double scale = 1.0 / sum;
		if (std::isfinite(scale)) for (int k = 0; k < 4; k++) w[k] = float(w[k] * scale);
		else { w[0] = 1; w[1] = w[2] = w[3] = 0; }
	}
	return true;
}

SkinnedBody::SkinnedBody(const SkinData& s, const HumanoidRig& rig) : skin(s) {
	std::map<std::string, int> byKey;
	const auto& att = rig.data().attachments;
	for (size_t k = 0; k < att.size(); k++) byKey[boneKey(att[k].bone)] = int(k);
	valid = true;
	for (const std::string& n : skin.boneNames) { auto it = byKey.find(boneKey(n)); if (it == byKey.end()) { valid = false; attachmentOf.push_back(0); } else attachmentOf.push_back(it->second); }
	positions.assign(size_t(skin.vertexCount) * 3, 0);
	normals.assign(size_t(skin.vertexCount) * 3, 0);
	boneM.resize(skin.boneNames.size());
}

void SkinnedBody::update(const HumanoidRig& rig) {
	if (!valid) return;
	rig.nativeMatrices(nativeM);
	for (size_t i = 0; i < boneM.size(); i++) mul(nativeM[attachmentOf[i]], skin.inverseBind[i], boneM[i]);
	const uint32_t V = skin.vertexCount;
	for (uint32_t v = 0; v < V; v++) {
		const double x = skin.positions[v * 3], y = skin.positions[v * 3 + 1], z = skin.positions[v * 3 + 2];
		const double nx = skin.normals[v * 3], ny = skin.normals[v * 3 + 1], nz = skin.normals[v * 3 + 2];
		double px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
		for (int k = 0; k < 4; k++) {
			const double w = skin.weights[v * 4 + k];
			if (w == 0) continue;
			const double* e = boneM[skin.joints[v * 4 + k]].e;
			px += (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
			py += (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
			pz += (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
			qx += (e[0] * nx + e[4] * ny + e[8] * nz) * w;
			qy += (e[1] * nx + e[5] * ny + e[9] * nz) * w;
			qz += (e[2] * nx + e[6] * ny + e[10] * nz) * w;
		}
		positions[v * 3] = px; positions[v * 3 + 1] = py; positions[v * 3 + 2] = pz;
		double l = std::sqrt(qx * qx + qy * qy + qz * qz); if (l == 0) l = 1;
		normals[v * 3] = qx / l; normals[v * 3 + 1] = qy / l; normals[v * 3 + 2] = qz / l;
	}
}

} // namespace tttc
