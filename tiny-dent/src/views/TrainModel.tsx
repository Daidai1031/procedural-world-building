import { useEffect, useMemo } from 'react'
import { createTrainModel } from '../render/models/train'

export function TrainModel({ passenger }: { passenger: boolean }) {
  const model = useMemo(() => createTrainModel(passenger), [passenger])
  useEffect(() => () => model.dispose(), [model])
  return <primitive object={model.object} />
}
