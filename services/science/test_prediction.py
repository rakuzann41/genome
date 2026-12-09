import unittest
import numpy as np
from prediction import bin_pair, select_channel, exon_mask, predict
import pandas as pd
from types import SimpleNamespace

class PredictionTest(unittest.TestCase):
    def test_same_bins_preserve_ref_alt_and_delta(self):
        ref, alt = bin_pair(np.arange(8.), np.arange(8.)+2, bins=4)
        self.assertEqual(ref, [0.5,2.5,4.5,6.5])
        self.assertEqual(alt, [2.5,4.5,6.5,8.5])
    def test_nonfinite_or_misaligned_rejected(self):
        with self.assertRaises(ValueError): bin_pair(np.array([1.,np.nan]),np.array([1.,2.]))
        with self.assertRaises(ValueError): bin_pair(np.ones(3),np.ones(4))

class GenePredictionTest(unittest.TestCase):
    def test_negative_strand_selected_and_missing_observed_rejected(self):
        metadata = pd.DataFrame([
            {'strand': '+', 'imputation_mode': 'observed'},
            {'strand': '-', 'imputation_mode': 'observed'},
        ])
        self.assertEqual(select_channel(metadata, -1), 1)
        with self.assertRaises(ValueError):
            select_channel(metadata.iloc[:1], -1)

    def test_exons_use_one_based_inclusive_coordinates(self):
        mask = exon_mask(100, 1, 8, [{'start': 102, 'end': 104}])
        self.assertEqual(np.flatnonzero(mask).tolist(), [1, 2, 3])

    def test_gene_metrics_exclude_introns_and_opposite_strand(self):
        metadata = pd.DataFrame([
            {'strand': '+', 'imputation_mode': 'observed'},
            {'strand': '-', 'imputation_mode': 'observed'},
        ])
        ref = np.ones((8, 2))
        alt = ref.copy()
        alt[:, 0] = 1000
        alt[1:4, 1] = 2
        alt[7, 1] = 500
        def track(values):
            return SimpleNamespace(values=values, metadata=metadata, resolution=1)
        model = SimpleNamespace(predict_variant=lambda **kwargs: SimpleNamespace(
            reference=SimpleNamespace(rna_seq=track(ref)),
            alternate=SimpleNamespace(rna_seq=track(alt))))
        result = predict(model, {
            'chromosome': 'chr7', 'position_1based': 1, 'ref': 'A', 'alt': 'T',
        }, [{'condition': 'test', 'biosample_name': 'test'}], {
            'strand': -1, 'exons': [{'start': 2, 'end': 4}],
        })
        metrics = result['conditions'][0]['gene_metrics']
        self.assertEqual(metrics['covered_bases'], 3)
        self.assertEqual(metrics['relative_change_percent'], 100)
        self.assertEqual(metrics['max_abs_delta'], 1)

if __name__ == '__main__': unittest.main()
