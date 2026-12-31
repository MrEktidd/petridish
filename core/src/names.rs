use crate::rng::Rng;
const A: [&str; 14] = ["Vel", "Oru", "Ny", "Cal", "Ith", "Zo", "Mir", "Qua", "Ser", "Ux", "Lum", "Thal", "Eph", "Kor"];
const B: [&str; 7] = ["a", "i", "o", "u", "ae", "y", "ie"];
const C: [&str; 12] = ["lith", "mera", "dusa", "phage", "nid", "vora", "zoa", "thrix", "bloom", "ciliate", "plax", "wisp"];
pub fn species(rng: &mut Rng) -> String {
    let a = A[rng.int(A.len())]; let b = B[rng.int(B.len())]; let c = C[rng.int(C.len())];
    format!("{a}{b}{c}")
}
pub fn strain(rng: &mut Rng) -> String {
    let a = A[rng.int(A.len())]; let b = B[rng.int(B.len())];
    format!("{a}{b} virus {}", 1 + rng.int(99))
}
