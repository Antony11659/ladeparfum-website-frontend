import { useState } from 'react'
import { bottleImages } from '../config/bottleImages.js'
import PerfumePlaceholder from './PerfumePlaceholder.jsx'

export default function CartItemImage({ volume }) {
  const [failedImage, setFailedImage] = useState(null)
  const imageUrl = bottleImages[volume]

  return (
    <div className="cart-item-image">
      {imageUrl && failedImage !== imageUrl
        ? <img src={imageUrl} alt={`Флакон La De Parfum, ${volume} мл`} loading="lazy" onError={() => setFailedImage(imageUrl)} />
        : <PerfumePlaceholder />}
    </div>
  )
}
