import unittest
import numpy as np
from prediction import bin_pair

class PredictionTest(unittest.TestCase):
    def test_same_bins_preserve_ref_alt_and_delta(self):
        ref, alt = bin_pair(np.arange(8.), np.arange(8.)+2, bins=4)
        self.assertEqual(ref, [0.5,2.5,4.5,6.5])
        self.assertEqual(alt, [2.5,4.5,6.5,8.5])
    def test_nonfinite_or_misaligned_rejected(self):
        with self.assertRaises(ValueError): bin_pair(np.array([1.,np.nan]),np.array([1.,2.]))
        with self.assertRaises(ValueError): bin_pair(np.ones(3),np.ones(4))
if __name__ == '__main__': unittest.main()
