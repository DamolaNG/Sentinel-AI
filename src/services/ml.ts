import { RandomForestClassifier } from 'ml-random-forest';
import { FeatureVector, Transaction } from '../types';
import { FeatureEngineering } from './features';

export class FraudModel {
  private model: RandomForestClassifier;
  private isTrained: boolean = false;

  constructor() {
    this.model = new RandomForestClassifier({
      nEstimators: 50,
      seed: 42,
      treeOptions: {
        maxDepth: 10
      }
    });
  }

  // Pre-train with some synthetic data to avoid cold start
  async trainInitial() {
    const trainingData: number[][] = [];
    const labels: number[] = [];

    // Generate synthetic "normal" data
    for (let i = 0; i < 100; i++) {
      trainingData.push([
        Math.random() * 100, // amount
        Math.random() * 2,   // freq
        50,                  // avg
        3600,                // time
        0.5,                 // dev
        0                    // loc
      ]);
      labels.push(0); // Normal
    }

    // Generate synthetic "fraud" data
    for (let i = 0; i < 20; i++) {
      trainingData.push([
        Math.random() * 5000 + 1000, // high amount
        Math.random() * 10 + 5,      // high freq
        50,                          // low avg
        10,                          // low time
        5.0,                         // high dev
        1                            // loc change
      ]);
      labels.push(1); // Fraud
    }

    this.model.train(trainingData, labels);
    this.isTrained = true;
    console.log('ML Model trained with synthetic data');
  }

  predict(features: FeatureVector): number {
    if (!this.isTrained) return 0.1;
    
    const input = FeatureEngineering.toArray(features);
    // Fraction of trees in the forest that vote for the fraud class (label 1).
    // This is a real, deterministic score in [0, 1], so the same transaction
    // always gets the same risk score and borderline cases land in the middle.
    const [fraudProbability] = this.model.predictProbability([input], 1);
    return fraudProbability;
  }
}
